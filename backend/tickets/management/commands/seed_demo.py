"""
Reproducible demo data:  python manage.py seed_demo [--reset] [--tickets 120]

Creates the reference data (properties, clients, offices, floors, departments,
issue types), one seeded account per role (plus extras so filters are useful)
and a set of tickets spread across every status with a realistic activity
history. A fixed random seed keeps the output identical on every run.
"""

import random
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from tickets.models import (
    Assessment,
    Client,
    ClientOffice,
    Department,
    Floor,
    IssueType,
    Notification,
    Property,
    Ticket,
    TicketActivity,
    TicketStatus,
)

User = get_user_model()
DEMO_PASSWORD = "UrbanVault@123"

DEPARTMENTS = {
    "Technical": {
        "poc": ("poc.dhananjaya", "Dhananjaya", "Murthy", "Technical Manager"),
        "workers": [("worker.prakash", "Prakash", "Kumar", "Technician"), ("worker.ravi", "Ravi", "N", "Electrician")],
        "issues": ["AC not cooling", "Lights flickering", "Power outage", "Water leakage"],
    },
    "IT": {
        "poc": ("poc.abdul", "Abdul", "Rahman", "IT Manager"),
        "workers": [("worker.sameer", "Sameer", "A", "IT Support Engineer")],
        "issues": ["Internet not working", "Wi-Fi slow", "Printer not working", "Projector issue"],
    },
    "Housekeeping": {
        "poc": ("poc.lakshmi", "Lakshmi", "R", "Housekeeping Manager"),
        "workers": [("worker.manju", "Manju", "S", "Housekeeping Staff")],
        "issues": ["Pantry not cleaned", "Washroom not clean", "Garbage not cleared"],
    },
}

FACILITY_MANAGERS = [
    ("fm.chandan", "Chandan", "S", ["UV Koramangala", "UV Indiranagar"]),
    ("fm.meera", "Meera", "K", ["UV Whitefield"]),
]

# client name, property, office number, floors, client POC
CLIENTS = [
    ("Harness", "UV Koramangala", "1317", ["2F", "3F"], ("client.chaitanya", "Chaitanya", "M")),
    ("Nimbus Labs", "UV Koramangala", "402", ["4F"], ("client.neha", "Neha", "P")),
    ("Orbit Fintech", "UV Indiranagar", "210", ["1F", "2F", "3F"], ("client.arjun", "Arjun", "R")),
    ("Kite Health", "UV Whitefield", "905", ["9F"], ("client.divya", "Divya", "S")),
]

DESCRIPTIONS = {
    "AC not cooling": "The air conditioning units have stopped cooling effectively since this morning. "
    "The units appear to be running but producing warm air.",
    "Internet not working": "No internet connectivity on the office network since 10 AM. Calls are dropping.",
    "Pantry not cleaned": "Pantry counters and sink were not cleaned after lunch.",
}

COMMENTS = [
    "Checked on site, will update shortly.",
    "Please treat this as urgent, the team is affected.",
    "Spare part requested from the vendor.",
    "Work completed, please verify.",
]


class Command(BaseCommand):
    help = "Seed demo accounts, reference data and tickets."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete existing demo data first.")
        parser.add_argument("--tickets", type=int, default=120)

    @transaction.atomic
    def handle(self, *args, **opts):
        if opts["reset"]:
            self._reset()
        elif Ticket.objects.exists():
            self.stdout.write(self.style.WARNING("Demo data already present - use --reset to recreate."))
            return

        rng = random.Random(42)
        users = self._seed_people_and_places()
        count = self._seed_tickets(rng, users, opts["tickets"])
        self.stdout.write(self.style.SUCCESS(f"Seeded {count} tickets. Demo password for all accounts: {DEMO_PASSWORD}"))

    # ------------------------------------------------------------------ helpers
    def _reset(self):
        Notification.objects.all().delete()
        Assessment.objects.all().delete()
        TicketActivity.objects.all().delete()
        Ticket.objects.all().delete()
        # Delete in FK order; never null out client_office (a DB constraint forbids it).
        User.objects.filter(is_superuser=False, role__in=[User.Role.CLIENT, User.Role.WORKER]).delete()
        User.objects.filter(is_superuser=False).update(department=None)
        IssueType.objects.all().delete()
        Department.objects.all().delete()
        Floor.objects.all().delete()
        ClientOffice.objects.all().delete()
        Client.objects.all().delete()
        Property.objects.all().delete()
        User.objects.filter(is_superuser=False).delete()

    def _user(self, username, first, last, role, designation="", **extra):
        user, _ = User.objects.update_or_create(
            username=username,
            defaults={"first_name": first, "last_name": last, "role": role, "designation": designation, **extra},
        )
        user.set_password(DEMO_PASSWORD)
        user.save()
        return user

    def _seed_people_and_places(self):
        properties = {}
        for username, first, last, prop_names in FACILITY_MANAGERS:
            fm = self._user(username, first, last, User.Role.FACILITY_MANAGER, "Facility Manager")
            for name in prop_names:
                properties[name] = Property.objects.create(name=name, facility_manager=fm)

        offices = []
        for client_name, prop_name, number, floors, (username, first, last) in CLIENTS:
            client = Client.objects.create(name=client_name)
            office = ClientOffice.objects.create(client=client, building=properties[prop_name], office_number=number)
            for i, label in enumerate(floors):
                Floor.objects.create(office=office, label=label, sort_order=i)
            self._user(username, first, last, User.Role.CLIENT, "Client POC", client_office=office)
            offices.append(office)

        workers_by_dept = {}
        for dept_name, cfg in DEPARTMENTS.items():
            p_user, p_first, p_last, p_desig = cfg["poc"]
            poc = self._user(p_user, p_first, p_last, User.Role.DEPT_POC, p_desig)
            dept = Department.objects.create(name=dept_name, poc=poc)
            poc.department = dept
            poc.save(update_fields=["department"])

            for name in cfg["issues"]:
                IssueType.objects.create(name=name, department=dept)
            workers_by_dept[dept.pk] = [
                self._user(u, f, l, User.Role.WORKER, d, department=dept) for u, f, l, d in cfg["workers"]
            ]
        return {"offices": offices, "workers_by_dept": workers_by_dept}

    def _seed_tickets(self, rng, users, total):
        issue_types = list(IssueType.objects.select_related("department__poc"))
        now = timezone.now()
        statuses = (
            [TicketStatus.PENDING_ASSIGNMENT] * 4
            + [TicketStatus.PENDING_ASSESSMENT] * 3
            + [TicketStatus.PENDING_POC_REVIEW] * 2
            + [TicketStatus.RESOLVED] * 2
        )

        for i in range(total):
            office = users["offices"][i % len(users["offices"])]
            primary = issue_types[i % len(issue_types)]
            dept = primary.department
            # Occasionally add a second issue from the same department (multi-select).
            same_dept = [it for it in issue_types if it.department_id == dept.pk and it.pk != primary.pk]
            issues = [primary] + ([rng.choice(same_dept)] if same_dept and rng.random() < 0.25 else [])
            floors = list(office.floors.all())
            chosen_floors = rng.sample(floors, k=rng.randint(1, len(floors))) if len(floors) > 1 else floors

            creator = office.client_users.first() if rng.random() < 0.7 else office.building.facility_manager
            created_at = now - timedelta(days=rng.randint(0, 60), hours=rng.randint(0, 23), minutes=rng.randint(0, 59))
            status = statuses[i % len(statuses)] if i >= 3 else TicketStatus.PENDING_ASSIGNMENT
            worker = rng.choice(users["workers_by_dept"][dept.pk])

            ticket = Ticket.objects.create(
                office=office,
                created_by=creator,
                department=dept,
                description=DESCRIPTIONS.get(primary.name, f"{primary.name} reported in {office.label}."),
                status=TicketStatus.PENDING_ASSIGNMENT,
            )
            ticket.issues.set(issues)
            ticket.floors.set(chosen_floors)

            events = [
                (creator, TicketActivity.Action.CREATED, "", "", ""),
                (None, TicketActivity.Action.AUTO_ASSIGNED, "Unassigned", dept.poc.display_name, ""),
            ]
            resolved_at = None
            if status != TicketStatus.PENDING_ASSIGNMENT:
                events.append(
                    (dept.poc, TicketActivity.Action.WORKER_ASSIGNED, "Unassigned", worker.display_name, "")
                )
            if status in (TicketStatus.PENDING_POC_REVIEW, TicketStatus.RESOLVED):
                outcome = rng.choice(list(Assessment.Outcome))
                note = rng.choice(COMMENTS)
                Assessment.objects.create(ticket=ticket, worker=worker, outcome=outcome, comment=note)
                events.append(
                    (worker, TicketActivity.Action.STATUS_CHANGED, "Open", "Technician Closed", f"{outcome.label}: {note}")
                )
            if status == TicketStatus.RESOLVED:
                resolved_at = created_at + timedelta(hours=len(events) + 2)
                client_user = office.client_users.first()
                events.append((client_user, TicketActivity.Action.RESOLVED, "Open", "Resolved", ""))
            if rng.random() < 0.3:
                events.append((creator, TicketActivity.Action.COMMENTED, "", "", rng.choice(COMMENTS)))

            for step, (actor, action, from_v, to_v, comment) in enumerate(events):
                activity = TicketActivity.objects.create(
                    ticket=ticket, actor=actor, action=action, from_value=from_v, to_value=to_v, comment=comment
                )
                TicketActivity.objects.filter(pk=activity.pk).update(created_at=created_at + timedelta(hours=step))

            Ticket.objects.filter(pk=ticket.pk).update(
                created_at=created_at,
                status=status,
                assigned_worker=worker if status != TicketStatus.PENDING_ASSIGNMENT else None,
                resolved_at=resolved_at,
            )
        return total
