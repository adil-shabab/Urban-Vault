import django_filters
from django.db.models import Count, Prefetch
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from accounts.models import User

from . import services
from .models import OPEN_STATUSES, Client, Department, IssueType, Ticket, TicketActivity, TicketStatus
from .serializers import (
    ActivitySerializer,
    AssessmentInputSerializer,
    AssignWorkerSerializer,
    ChangeDepartmentSerializer,
    CommentSerializer,
    IssueTypeSerializer,
    OfficeSerializer,
    TicketCreateSerializer,
    TicketDetailSerializer,
    TicketListSerializer,
    UserBriefSerializer,
)


class TicketFilter(django_filters.FilterSet):
    tab = django_filters.ChoiceFilter(choices=[("open", "Open"), ("closed", "Closed")], method="filter_tab")
    client = django_filters.NumberFilter(field_name="office__client_id")
    department = django_filters.NumberFilter(field_name="department_id")
    facility_manager = django_filters.NumberFilter(field_name="office__building__facility_manager_id")
    status = django_filters.MultipleChoiceFilter(choices=TicketStatus.choices)
    waiting_on_me = django_filters.BooleanFilter(method="filter_waiting_on_me")

    class Meta:
        model = Ticket
        fields = ["tab", "client", "department", "facility_manager", "status", "waiting_on_me"]

    def filter_waiting_on_me(self, queryset, name, value):
        q = services.waiting_on_user_q(self.request.user)
        return queryset.filter(q) if value else queryset.exclude(q)

    def filter_tab(self, queryset, name, value):
        if value == "open":
            return queryset.filter(status__in=OPEN_STATUSES)
        return queryset.exclude(status__in=OPEN_STATUSES)


class TicketViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, mixins.CreateModelMixin, viewsets.GenericViewSet):
    """
    GET  /api/tickets/?tab=open&search=ac&client=1&department=2&facility_manager=3&status=..&ordering=-created_at&page=2
    POST /api/tickets/
    GET  /api/tickets/{id}/
    POST /api/tickets/{id}/assign-worker/ | change-department/ | assessment/ | resolve/ | comments/
    """

    filterset_class = TicketFilter
    search_fields = ["issues__name", "description"]
    ordering_fields = ["created_at"]
    ordering = ["-created_at", "-id"]

    def get_queryset(self):
        # Query optimisation: everything the list/detail serializers touch is loaded up front,
        # so a page of tickets costs a constant number of queries (see test_list_query_count).
        qs = services.visible_tickets(self.request.user).select_related(
            "office__client",
            "office__building__facility_manager",
            "department__poc",
            "assigned_worker",
            "created_by",
        ).prefetch_related("issues", "floors")
        if self.action == "retrieve":
            qs = qs.prefetch_related(
                Prefetch("activities", queryset=TicketActivity.objects.select_related("actor")),
                "assessments__worker",
            )
        return qs

    def get_serializer_class(self):
        if self.action == "retrieve":
            return TicketDetailSerializer
        if self.action == "create":
            return TicketCreateSerializer
        return TicketListSerializer

    def _detail(self, ticket_id, code=status.HTTP_200_OK):
        ticket = self.get_queryset().prefetch_related(
            Prefetch("activities", queryset=TicketActivity.objects.select_related("actor")), "assessments__worker"
        ).get(pk=ticket_id)
        return Response(TicketDetailSerializer(ticket, context=self.get_serializer_context()).data, status=code)

    def _input(self, serializer_class):
        serializer = serializer_class(data=self.request.data, context=self.get_serializer_context())
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def create(self, request, *args, **kwargs):
        if not services.can_create(request.user):  # permission before validation
            raise PermissionDenied("Only clients and facility managers can create tickets.")
        data = self._input(TicketCreateSerializer)
        ticket = services.create_ticket(
            request.user,
            office=data["office"],
            issues=data["issues"],
            floors=data.get("floors", []),
            description=data.get("description", ""),
        )
        return self._detail(ticket.pk, status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="assign-worker")
    def assign_worker(self, request, pk=None):
        data = self._input(AssignWorkerSerializer)
        services.assign_worker(pk, request.user, data["worker"])
        return self._detail(pk)

    @action(detail=True, methods=["post"], url_path="change-department")
    def change_department(self, request, pk=None):
        data = self._input(ChangeDepartmentSerializer)
        services.change_department(pk, request.user, data["department"], data["note"])
        # The POC usually loses visibility after forwarding; return a minimal body in that case.
        if not self.get_queryset().filter(pk=pk).exists():
            return Response({"id": int(pk), "forwarded": True})
        return self._detail(pk)

    @action(detail=True, methods=["post"])
    def assessment(self, request, pk=None):
        data = self._input(AssessmentInputSerializer)
        services.submit_assessment(pk, request.user, data["outcome"], data["comment"])
        return self._detail(pk)

    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        services.resolve(pk, request.user)
        return self._detail(pk)

    @action(detail=True, methods=["post"])
    def comments(self, request, pk=None):
        data = self._input(CommentSerializer)
        activity = services.add_comment(pk, request.user, data["text"])
        return Response(ActivitySerializer(activity).data, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["get"])
    def summary(self, request):
        """Counters for the list header, scoped to what this user can see."""
        visible = services.visible_tickets(request.user)
        by_status = dict(visible.values_list("status").annotate(n=Count("id")).values_list("status", "n"))
        counts = {value: by_status.get(value, 0) for value in TicketStatus.values}
        return Response(
            {
                "open": sum(counts[s] for s in OPEN_STATUSES),
                "closed": counts[TicketStatus.RESOLVED],
                "waiting_on_me": visible.filter(services.waiting_on_user_q(request.user)).count(),
                "by_status": counts,
            }
        )

    @action(detail=True, methods=["get"], url_path="assignable-workers")
    def assignable_workers(self, request, pk=None):
        ticket = self.get_object()
        if "assign_worker" not in services.allowed_actions(ticket, request.user):
            return Response([])
        workers = User.objects.filter(role=User.Role.WORKER, department=ticket.department, is_active=True).order_by("first_name")
        return Response(UserBriefSerializer(workers, many=True).data)


@api_view(["GET"])
def meta(request):
    """Dropdown/filter options scoped to the current user."""
    user = request.user
    offices = services.creatable_offices(user).select_related("client").prefetch_related("floors")
    visible = services.visible_tickets(user)
    return Response(
        {
            "can_create": services.can_create(user),
            "offices": OfficeSerializer(offices, many=True).data,
            "issue_types": IssueTypeSerializer(IssueType.objects.all(), many=True).data,
            "departments": [
                {"id": d.id, "name": d.name, "poc": UserBriefSerializer(d.poc).data}
                for d in Department.objects.select_related("poc").order_by("name")
            ],
            # Filter options only list values that occur in tickets this user can see.
            "filter_departments": list(
                Department.objects.filter(tickets__in=visible).distinct().order_by("name").values("id", "name")
            ),
            "clients": list(
                Client.objects.filter(offices__tickets__in=visible).distinct().order_by("name").values("id", "name")
            ),
            "facility_managers": UserBriefSerializer(
                User.objects.filter(managed_properties__offices__tickets__in=visible).distinct().order_by("first_name"),
                many=True,
            ).data,
            "statuses": [{"value": v, "label": label} for v, label in TicketStatus.choices],
        }
    )


@api_view(["GET"])
def dashboard(request):
    """Aggregates for the home dashboard, scoped to the tickets this user can see."""
    from datetime import timedelta

    from django.db.models import Avg, DurationField, ExpressionWrapper, F
    from django.db.models.functions import TruncDate
    from django.utils import timezone

    user = request.user
    visible = services.visible_tickets(user)
    open_qs = visible.filter(status__in=OPEN_STATUSES)
    now = timezone.now()
    today = timezone.localdate()
    start = today - timedelta(days=13)

    per_day = dict(
        visible.filter(created_at__date__gte=start)
        .annotate(day=TruncDate("created_at"))
        .values("day")
        .annotate(n=Count("id"))
        .values_list("day", "n")
    )
    week_ago = now - timedelta(days=7)
    resolution = visible.filter(status=TicketStatus.RESOLVED).aggregate(
        avg=Avg(ExpressionWrapper(F("resolved_at") - F("created_at"), output_field=DurationField()))
    )["avg"]
    recent = (
        TicketActivity.objects.filter(ticket__in=visible)
        .select_related("actor", "ticket")
        .prefetch_related("ticket__issues")
        .order_by("-created_at", "-id")[:8]
    )

    return Response(
        {
            "open": open_qs.count(),
            "waiting_on_me": visible.filter(services.waiting_on_user_q(user)).count(),
            "raised_this_week": visible.filter(created_at__gte=week_ago).count(),
            "resolved_this_week": visible.filter(resolved_at__gte=week_ago).count(),
            "avg_resolution_hours": round(resolution.total_seconds() / 3600, 1) if resolution else None,
            "by_status": dict(open_qs.values_list("status").annotate(n=Count("id")).values_list("status", "n")),
            "trend": [
                {"date": (start + timedelta(days=i)).isoformat(), "count": per_day.get(start + timedelta(days=i), 0)}
                for i in range(14)
            ],
            "open_by_department": list(
                open_qs.values("department__id", "department__name")
                .annotate(count=Count("id"))
                .order_by("-count", "department__name")
                .values("count", id=F("department__id"), name=F("department__name"))
            ),
            "top_issues": list(
                IssueType.objects.filter(tickets__in=open_qs)
                .annotate(count=Count("tickets", distinct=True))
                .order_by("-count", "name")
                .values("id", "name", "count")[:5]
            ),
            "recent_activity": [
                {
                    **ActivitySerializer(a).data,
                    "ticket": {"id": a.ticket_id, "code": a.ticket.code, "title": ", ".join(i.name for i in a.ticket.issues.all())},
                }
                for a in recent
            ],
        }
    )


@api_view(["GET"])
def quick_issues(request):
    office = services.creatable_offices(request.user).filter(pk=request.query_params.get("office")).first()
    if office is None:
        return Response([])
    ids = services.quick_issue_ids(office)
    by_id = {i.id: i for i in IssueType.objects.filter(pk__in=ids)}
    return Response(IssueTypeSerializer([by_id[i] for i in ids], many=True).data)

