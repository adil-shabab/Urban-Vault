from django.conf import settings
from django.db import models
from django.db.models import Q

TICKET_CODE_OFFSET = 1000  # #TKT-1001, #TKT-1002, ... like the wireframe's #TKT-1042


class Property(models.Model):
    """A building operated by Urban Vault. Each property has one Facility Manager."""

    name = models.CharField(max_length=120, unique=True)
    facility_manager = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="managed_properties",
        limit_choices_to={"role": "FACILITY_MANAGER"},
    )

    class Meta:
        verbose_name_plural = "properties"

    def __str__(self):
        return self.name


class Client(models.Model):
    """A company renting office space, e.g. Harness."""

    name = models.CharField(max_length=120, unique=True)

    def __str__(self):
        return self.name


class ClientOffice(models.Model):
    """A client's office inside a property. It can span one or more floors."""

    client = models.ForeignKey(Client, on_delete=models.PROTECT, related_name="offices")
    building = models.ForeignKey(Property, on_delete=models.PROTECT, related_name="offices")
    office_number = models.CharField(max_length=20)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["building", "office_number"], name="unique_office_per_property"),
        ]

    @property
    def label(self):
        return f"{self.client.name}-{self.office_number}"  # "Harness-1317"

    def __str__(self):
        return self.label


class Floor(models.Model):
    office = models.ForeignKey(ClientOffice, on_delete=models.CASCADE, related_name="floors")
    label = models.CharField(max_length=10)  # "2F"
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "label"]
        constraints = [
            models.UniqueConstraint(fields=["office", "label"], name="unique_floor_per_office"),
        ]

    def __str__(self):
        return self.label


class Department(models.Model):
    """Internal Urban Vault team (Technical, IT, Housekeeping...) with one POC."""

    name = models.CharField(max_length=60, unique=True)
    poc = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="headed_department",
        limit_choices_to={"role": "DEPT_POC"},
    )

    def __str__(self):
        return self.name


class IssueType(models.Model):
    """A kind of problem ("AC not cooling"). Each issue type belongs to one department."""

    name = models.CharField(max_length=80, unique=True)
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name="issue_types")

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class TicketStatus(models.TextChoices):
    PENDING_ASSIGNMENT = "PENDING_ASSIGNMENT", "Pending Technician Assignment"
    PENDING_ASSESSMENT = "PENDING_ASSESSMENT", "Pending Technician Assessment"
    PENDING_POC_REVIEW = "PENDING_POC_REVIEW", "Pending Department POC Review"
    RESOLVED = "RESOLVED", "Resolved"


OPEN_STATUSES = [
    TicketStatus.PENDING_ASSIGNMENT,
    TicketStatus.PENDING_ASSESSMENT,
    TicketStatus.PENDING_POC_REVIEW,
]
STATUSES_WITH_WORKER = [TicketStatus.PENDING_ASSESSMENT, TicketStatus.PENDING_POC_REVIEW]


class Ticket(models.Model):
    office = models.ForeignKey(ClientOffice, on_delete=models.PROTECT, related_name="tickets")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="created_tickets")
    # The "concerned department": where the ticket currently sits. Its POC is the current owner.
    department = models.ForeignKey(Department, on_delete=models.PROTECT, related_name="tickets")
    assigned_worker = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="assigned_tickets",
    )
    issues = models.ManyToManyField(IssueType, related_name="tickets")
    floors = models.ManyToManyField(Floor, blank=True, related_name="tickets")
    description = models.TextField(blank=True)
    status = models.CharField(max_length=24, choices=TicketStatus.choices, default=TicketStatus.PENDING_ASSIGNMENT)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    resolved_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            # Every list request filters by open/closed status and sorts by created_at.
            models.Index(fields=["status", "-created_at"], name="ticket_status_created_idx"),
        ]
        constraints = [
            # A ticket waiting for (or past) technician assessment must have a technician.
            models.CheckConstraint(
                name="worker_required_after_assignment",
                condition=~Q(status__in=STATUSES_WITH_WORKER) | Q(assigned_worker__isnull=False),
            ),
            # resolved_at is set if and only if the ticket is resolved.
            models.CheckConstraint(
                name="resolved_at_matches_status",
                condition=(Q(status=TicketStatus.RESOLVED) & Q(resolved_at__isnull=False))
                | (~Q(status=TicketStatus.RESOLVED) & Q(resolved_at__isnull=True)),
            ),
        ]

    @property
    def code(self):
        return f"TKT-{TICKET_CODE_OFFSET + self.pk}" if self.pk else "TKT-new"

    @property
    def is_open(self):
        return self.status in OPEN_STATUSES

    def __str__(self):
        return f"#{self.code}"


class TicketActivity(models.Model):
    """
    Append-only audit trail shown as the ticket's ACTIVITY timeline.
    actor = NULL means the System (e.g. auto-assignment).
    """

    class Action(models.TextChoices):
        CREATED = "CREATED", "created the ticket"
        AUTO_ASSIGNED = "AUTO_ASSIGNED", "auto-assigned the ticket"
        WORKER_ASSIGNED = "WORKER_ASSIGNED", "assigned technician"
        DEPARTMENT_CHANGED = "DEPARTMENT_CHANGED", "changed department"
        STATUS_CHANGED = "STATUS_CHANGED", "changed status of the ticket"
        RESOLVED = "RESOLVED", "marked the ticket as resolved"
        COMMENTED = "COMMENTED", "commented"

    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name="activities")
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.PROTECT, related_name="ticket_activities"
    )
    action = models.CharField(max_length=24, choices=Action.choices)
    from_value = models.CharField(max_length=120, blank=True)
    to_value = models.CharField(max_length=120, blank=True)
    comment = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]
        indexes = [models.Index(fields=["ticket", "created_at"], name="activity_ticket_created_idx")]

    @property
    def is_comment(self):
        return self.action == self.Action.COMMENTED

    def __str__(self):
        return f"{self.ticket} {self.action}"


class Assessment(models.Model):
    class Outcome(models.TextChoices):
        FULLY_RESOLVED = "FULLY_RESOLVED", "Mark Fully Resolved"
        PARTIALLY_RESOLVED = "PARTIALLY_RESOLVED", "Mark Partially Resolved"
        SUGGEST_CHANGE = "SUGGEST_CHANGE", "Suggest Department/Worker Change"

    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name="assessments")
    worker = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="assessments")
    outcome = models.CharField(max_length=24, choices=Outcome.choices)
    comment = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]


class Notification(models.Model):
    """
    Outbox row for the asynchronous (simulated) notification sent by Celery.
    `idempotency_key` is unique, so the same event can never create two
    notifications, and the task skips rows that are already SENT.
    """

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        SENT = "SENT", "Sent"
        FAILED = "FAILED", "Failed"

    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name="notifications")
    event = models.CharField(max_length=40)
    message = models.CharField(max_length=255)
    idempotency_key = models.CharField(max_length=120, unique=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    attempts = models.PositiveSmallIntegerField(default=0)
    last_error = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    sent_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
