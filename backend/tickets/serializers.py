from rest_framework import serializers

from accounts.models import User

from . import services
from .models import Assessment, ClientOffice, Department, Floor, IssueType, Ticket, TicketActivity, TicketStatus


class UserBriefSerializer(serializers.ModelSerializer):
    name = serializers.CharField(source="display_name")
    role_label = serializers.CharField(source="display_role")

    class Meta:
        model = User
        # No username: other people's login names are not the business of every role.
        fields = ["id", "name", "role", "role_label"]


class FloorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Floor
        fields = ["id", "label"]


class IssueTypeSerializer(serializers.ModelSerializer):
    department = serializers.PrimaryKeyRelatedField(read_only=True)

    class Meta:
        model = IssueType
        fields = ["id", "name", "department"]


class OfficeSerializer(serializers.ModelSerializer):
    client = serializers.CharField(source="client.name")
    label = serializers.CharField()
    floors = FloorSerializer(many=True)

    class Meta:
        model = ClientOffice
        fields = ["id", "label", "client", "office_number", "floors"]


class _TicketBase(serializers.ModelSerializer):
    code = serializers.CharField()
    status_label = serializers.CharField(source="get_status_display")
    office = serializers.SerializerMethodField()
    floors = FloorSerializer(many=True)
    issues = serializers.SerializerMethodField()
    department = serializers.SerializerMethodField()
    current_assignee = serializers.SerializerMethodField()
    created_by = UserBriefSerializer()
    is_open = serializers.BooleanField()
    action_required = serializers.SerializerMethodField()

    def get_office(self, ticket):
        office = ticket.office
        return {"id": office.id, "label": office.label, "client": office.client.name}

    def get_issues(self, ticket):
        return [{"id": i.id, "name": i.name} for i in ticket.issues.all()]  # prefetched

    def get_department(self, ticket):
        return {"id": ticket.department_id, "name": ticket.department.name}

    def get_current_assignee(self, ticket):
        # Whoever the next step belongs to: the technician only while assessing, otherwise the POC.
        working = ticket.status == TicketStatus.PENDING_ASSESSMENT and ticket.assigned_worker
        person = ticket.assigned_worker if working else ticket.department.poc
        return UserBriefSerializer(person).data

    def get_action_required(self, ticket):
        return services.action_required(ticket, self.context["request"].user)


class TicketListSerializer(_TicketBase):
    class Meta:
        model = Ticket
        fields = [
            "id",
            "code",
            "status",
            "status_label",
            "is_open",
            "office",
            "floors",
            "issues",
            "department",
            "current_assignee",
            "created_by",
            "created_at",
            "action_required",
        ]


class ActivitySerializer(serializers.ModelSerializer):
    actor = UserBriefSerializer(allow_null=True)
    action_label = serializers.CharField(source="get_action_display")
    is_comment = serializers.BooleanField()

    class Meta:
        model = TicketActivity
        fields = ["id", "actor", "action", "action_label", "from_value", "to_value", "comment", "is_comment", "created_at"]


class AssessmentSerializer(serializers.ModelSerializer):
    worker = UserBriefSerializer()
    outcome_label = serializers.CharField(source="get_outcome_display")

    class Meta:
        model = Assessment
        fields = ["id", "worker", "outcome", "outcome_label", "comment", "created_at"]


class TicketDetailSerializer(_TicketBase):
    activities = ActivitySerializer(many=True)
    assessments = AssessmentSerializer(many=True)
    assigned_worker = UserBriefSerializer(allow_null=True)
    department_poc = UserBriefSerializer(source="department.poc")
    facility_manager = UserBriefSerializer(source="office.building.facility_manager")
    allowed_actions = serializers.SerializerMethodField()

    class Meta:
        model = Ticket
        fields = TicketListSerializer.Meta.fields + [
            "description",
            "updated_at",
            "resolved_at",
            "assigned_worker",
            "department_poc",
            "facility_manager",
            "allowed_actions",
            "assessments",
            "activities",
        ]

    def get_allowed_actions(self, ticket):
        return services.allowed_actions(ticket, self.context["request"].user)


# ----------------------------------------------------------------------------- inputs
class TicketCreateSerializer(serializers.Serializer):
    office = serializers.PrimaryKeyRelatedField(queryset=ClientOffice.objects.all(), required=False)
    issues = serializers.PrimaryKeyRelatedField(queryset=IssueType.objects.all(), many=True, allow_empty=False)
    floors = serializers.PrimaryKeyRelatedField(queryset=Floor.objects.all(), many=True, required=False)
    description = serializers.CharField(required=False, allow_blank=True, default="", max_length=2000)

    def validate(self, attrs):
        user = self.context["request"].user
        if "office" not in attrs:
            if user.role == User.Role.CLIENT:
                attrs["office"] = user.client_office
            else:
                raise serializers.ValidationError({"office": ["Select a client."]})
        return attrs


class AssignWorkerSerializer(serializers.Serializer):
    worker = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(role=User.Role.WORKER))


class ChangeDepartmentSerializer(serializers.Serializer):
    department = serializers.PrimaryKeyRelatedField(queryset=Department.objects.select_related("poc"))
    note = serializers.CharField(max_length=2000, allow_blank=True)


class AssessmentInputSerializer(serializers.Serializer):
    outcome = serializers.ChoiceField(choices=Assessment.Outcome.choices)
    comment = serializers.CharField(max_length=2000, allow_blank=True)


class CommentSerializer(serializers.Serializer):
    text = serializers.CharField(max_length=2000, allow_blank=True)
