"""
Ticket business rules: who may see a ticket, which actions are allowed in
which state, and the state transitions themselves.

Every mutation:
  * runs inside one DB transaction,
  * locks the ticket row (SELECT ... FOR UPDATE) so two people acting at the
    same moment cannot both win (e.g. two POCs assigning different workers),
  * re-checks permission + state *after* taking the lock,
  * writes the ticket change and its TicketActivity row together,
  * schedules notifications only after the transaction commits.

Views call these functions; the UI only *reflects* `allowed_actions`, it never
decides anything on its own.
"""

import logging

from django.db import transaction
from django.db.models import Count, Q
from django.utils import timezone
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from accounts.models import User
from config.exceptions import InvalidTransition

from .models import (
    OPEN_STATUSES,
    Assessment,
    ClientOffice,
    Department,
    Ticket,
    TicketActivity,
    TicketStatus,
)

logger = logging.getLogger("tickets.services")

Action = TicketActivity.Action

# State machine: action -> statuses it may start from. Everything else is a 409.
TRANSITIONS = {
    "assign_worker": {TicketStatus.PENDING_ASSIGNMENT, TicketStatus.PENDING_POC_REVIEW},
    "change_department": {TicketStatus.PENDING_ASSIGNMENT, TicketStatus.PENDING_POC_REVIEW},
    "submit_assessment": {TicketStatus.PENDING_ASSESSMENT},
    "resolve": set(OPEN_STATUSES),
}


# --------------------------------------------------------------------------- visibility
def visible_tickets(user, queryset=None):
    """Row-level scoping. Anything outside this queryset is a 404 for the user."""
    qs = Ticket.objects.all() if queryset is None else queryset
    if user.role == User.Role.CLIENT:
        return qs.filter(office_id=user.client_office_id)
    if user.role == User.Role.FACILITY_MANAGER:
        return qs.filter(office__building__facility_manager=user)
    if user.role == User.Role.DEPT_POC:
        return qs.filter(department__poc=user)
    if user.role == User.Role.WORKER:
        return qs.filter(assigned_worker=user)
    return qs.none()


def waiting_on_user_q(user):
    """Tickets whose next step belongs to this user (the 'Action Required' set), as a Q filter."""
    if user.role == User.Role.DEPT_POC:
        return Q(department__poc=user, status__in=[TicketStatus.PENDING_ASSIGNMENT, TicketStatus.PENDING_POC_REVIEW])
    if user.role == User.Role.WORKER:
        return Q(assigned_worker=user, status=TicketStatus.PENDING_ASSESSMENT)
    return Q(pk__in=[])


def creatable_offices(user):
    if user.role == User.Role.CLIENT:
        return ClientOffice.objects.filter(pk=user.client_office_id)
    if user.role == User.Role.FACILITY_MANAGER:
        return ClientOffice.objects.filter(building__facility_manager=user)
    return ClientOffice.objects.none()


def can_create(user):
    return user.role in (User.Role.CLIENT, User.Role.FACILITY_MANAGER)


# --------------------------------------------------------------------------- permissions per action
def _is_current_poc(ticket, user):
    return user.role == User.Role.DEPT_POC and ticket.department.poc_id == user.pk


def _can(action, ticket, user):
    if action in ("assign_worker", "change_department"):
        return _is_current_poc(ticket, user)
    if action == "submit_assessment":
        return user.role == User.Role.WORKER and ticket.assigned_worker_id == user.pk
    if action == "resolve":
        return user.role == User.Role.CLIENT and ticket.office_id == user.client_office_id
    return False


def allowed_actions(ticket, user):
    """Actions the user can take right now. The frontend renders CTAs from this list."""
    actions = [a for a, states in TRANSITIONS.items() if ticket.status in states and _can(a, ticket, user)]
    actions.append("comment")  # anyone who can see the ticket may comment
    return actions


def action_required(ticket, user):
    """The 'Action Required' badge: the user is the one the ticket is waiting on."""
    return any(a != "resolve" and a != "comment" for a in allowed_actions(ticket, user))


def _check(action, ticket, user):
    if not _can(action, ticket, user):
        raise PermissionDenied("You are not allowed to perform this action on this ticket.")
    if ticket.status not in TRANSITIONS[action]:
        raise InvalidTransition(
            f"Cannot {action.replace('_', ' ')} while the ticket is '{ticket.get_status_display()}'."
        )


def _lock(ticket_id, user):
    """Lock the row and make sure the user can still see it (404 otherwise, no leaks)."""
    ticket = (
        visible_tickets(user, Ticket.objects.select_for_update(of=("self",)))
        .select_related("department__poc", "assigned_worker", "office")
        .filter(pk=ticket_id)
        .first()
    )
    if ticket is None:
        raise NotFound("Ticket not found.")
    return ticket


def _log(ticket, actor, action, from_value="", to_value="", comment=""):
    return TicketActivity.objects.create(
        ticket=ticket, actor=actor, action=action, from_value=from_value, to_value=to_value, comment=comment
    )


def _notify(ticket, recipient, event, message, unique_part):
    """Queue a notification once the surrounding transaction has committed."""
    from .notifications import queue_notification  # local import avoids a cycle

    transaction.on_commit(lambda: queue_notification(ticket.pk, recipient.pk, event, message, unique_part))


# --------------------------------------------------------------------------- create
@transaction.atomic
def create_ticket(user, *, office, issues, floors, description):
    if not can_create(user):
        raise PermissionDenied("Only clients and facility managers can create tickets.")
    if not creatable_offices(user).filter(pk=office.pk).exists():
        raise ValidationError({"office": ["You cannot create tickets for this office."]})

    issues = list(issues)
    if not issues:
        raise ValidationError({"issues": ["Select at least one issue."]})
    departments = {issue.department_id for issue in issues}
    if len(departments) > 1:
        # Assumption (README): one ticket = one department, so it has a single clear owner.
        raise ValidationError({"issues": ["Selected issues belong to different departments. Raise separate tickets."]})

    office_floors = list(office.floors.all())
    floors = list(floors)
    if len(office_floors) > 1 and not floors:
        raise ValidationError({"floors": ["This office has multiple floors - select where the issue is."]})
    if any(f.office_id != office.pk for f in floors):
        raise ValidationError({"floors": ["Floors must belong to the selected office."]})
    if len(office_floors) == 1:
        floors = office_floors

    if user.role == User.Role.FACILITY_MANAGER and not description.strip():
        raise ValidationError({"description": ["Description is required."]})

    department = Department.objects.select_related("poc").get(pk=departments.pop())
    ticket = Ticket.objects.create(office=office, created_by=user, department=department, description=description)
    ticket.issues.set(issues)
    ticket.floors.set(floors)

    _log(ticket, user, Action.CREATED)
    _log(ticket, None, Action.AUTO_ASSIGNED, "Unassigned", department.poc.display_name)
    _notify(ticket, department.poc, "ticket_routed", f"New ticket #{ticket.code} routed to {department.name}.", "created")
    logger.info("ticket_created ticket=%s department=%s by=%s", ticket.pk, department.pk, user.pk)
    return ticket


# --------------------------------------------------------------------------- transitions
@transaction.atomic
def assign_worker(ticket_id, user, worker):
    ticket = _lock(ticket_id, user)
    _check("assign_worker", ticket, user)
    if worker.role != User.Role.WORKER or worker.department_id != ticket.department_id or not worker.is_active:
        raise ValidationError({"worker": ["Choose a technician from this ticket's department."]})
    if ticket.assigned_worker_id == worker.pk and ticket.status == TicketStatus.PENDING_ASSESSMENT:
        raise InvalidTransition("This technician is already assigned.")

    previous = ticket.assigned_worker.display_name if ticket.assigned_worker else "Unassigned"
    ticket.assigned_worker = worker
    ticket.status = TicketStatus.PENDING_ASSESSMENT
    ticket.save(update_fields=["assigned_worker", "status", "updated_at"])
    activity = _log(ticket, user, Action.WORKER_ASSIGNED, previous, worker.display_name)
    _notify(ticket, worker, "worker_assigned", f"You have been assigned ticket #{ticket.code}.", f"assigned-{activity.pk}")
    logger.info("worker_assigned ticket=%s worker=%s by=%s", ticket.pk, worker.pk, user.pk)
    return ticket


@transaction.atomic
def change_department(ticket_id, user, department, note):
    ticket = _lock(ticket_id, user)
    _check("change_department", ticket, user)
    if department.pk == ticket.department_id:
        raise ValidationError({"department": ["The ticket is already in this department."]})
    if not note.strip():
        raise ValidationError({"note": ["A forwarding note is required."]})

    previous = ticket.department.name
    ticket.department = department
    ticket.assigned_worker = None
    ticket.status = TicketStatus.PENDING_ASSIGNMENT
    ticket.save(update_fields=["department", "assigned_worker", "status", "updated_at"])
    activity = _log(ticket, user, Action.DEPARTMENT_CHANGED, previous, department.name, note.strip())
    _notify(
        ticket,
        department.poc,
        "department_changed",
        f"Ticket #{ticket.code} was forwarded to {department.name}.",
        f"dept-{activity.pk}",
    )
    logger.info("department_changed ticket=%s to=%s by=%s", ticket.pk, department.pk, user.pk)
    return ticket


@transaction.atomic
def submit_assessment(ticket_id, user, outcome, comment):
    ticket = _lock(ticket_id, user)
    _check("submit_assessment", ticket, user)
    if not comment.strip():
        raise ValidationError({"comment": ["Please describe what you found."]})

    Assessment.objects.create(ticket=ticket, worker=user, outcome=outcome, comment=comment.strip())
    ticket.status = TicketStatus.PENDING_POC_REVIEW
    ticket.save(update_fields=["status", "updated_at"])
    label = Assessment.Outcome(outcome).label
    activity = _log(ticket, user, Action.STATUS_CHANGED, "Open", "Technician Closed", f"{label}: {comment.strip()}")
    _notify(
        ticket,
        ticket.department.poc,
        "assessment_submitted",
        f"{user.display_name} submitted an assessment on #{ticket.code}.",
        f"assessment-{activity.pk}",
    )
    return ticket


@transaction.atomic
def resolve(ticket_id, user):
    ticket = _lock(ticket_id, user)
    _check("resolve", ticket, user)
    ticket.status = TicketStatus.RESOLVED
    ticket.resolved_at = timezone.now()
    ticket.save(update_fields=["status", "resolved_at", "updated_at"])
    _log(ticket, user, Action.RESOLVED, "Open", "Resolved")
    return ticket


@transaction.atomic
def add_comment(ticket_id, user, text):
    ticket = visible_tickets(user).filter(pk=ticket_id).first()
    if ticket is None:
        raise NotFound("Ticket not found.")
    if not text.strip():
        raise ValidationError({"text": ["Comment cannot be empty."]})
    return _log(ticket, user, Action.COMMENTED, comment=text.strip())


def quick_issue_ids(office, limit=5):
    """Most frequent issue types in this office's history ("quick issues")."""
    return list(
        Ticket.issues.through.objects.filter(ticket__office=office)
        .values("issuetype_id")
        .annotate(n=Count("id"))
        .order_by("-n", "issuetype_id")
        .values_list("issuetype_id", flat=True)[:limit]
    )

