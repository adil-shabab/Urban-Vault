from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models import Q


class User(AbstractUser):
    """
    One user table for every role. The role decides which tickets a user can
    see and which actions they may perform (enforced in tickets/permissions.py
    and tickets/services.py, never only in the UI).
    """

    class Role(models.TextChoices):
        CLIENT = "CLIENT", "Client POC"
        FACILITY_MANAGER = "FACILITY_MANAGER", "Facility Manager"
        DEPT_POC = "DEPT_POC", "Department POC"
        WORKER = "WORKER", "Worker / Technician"

    role = models.CharField(max_length=20, choices=Role.choices)
    designation = models.CharField(
        max_length=60, blank=True, help_text='Shown next to the name, e.g. "Technical Manager".'
    )
    # A client POC belongs to exactly one client office.
    client_office = models.ForeignKey(
        "tickets.ClientOffice", null=True, blank=True, on_delete=models.PROTECT, related_name="client_users"
    )
    # Workers (and, for convenience, POCs) belong to a department.
    department = models.ForeignKey(
        "tickets.Department", null=True, blank=True, on_delete=models.PROTECT, related_name="members"
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                name="client_user_has_office",
                condition=~Q(role="CLIENT") | Q(client_office__isnull=False),
            ),
            # Workers must belong to a department. (A POC is linked via Department.poc.)
            models.CheckConstraint(
                name="worker_has_department",
                condition=~Q(role="WORKER") | Q(department__isnull=False),
            ),
        ]

    @property
    def display_name(self):
        return self.get_full_name() or self.username

    @property
    def display_role(self):
        return self.designation or self.get_role_display()

    def __str__(self):
        return f"{self.display_name} ({self.display_role})"
