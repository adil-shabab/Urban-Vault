"""Phase 1 - data model, constraints and seed command."""

import pytest
from django.db import IntegrityError, transaction

from accounts.models import User
from tickets.models import Floor, Ticket, TicketStatus


def test_seed_creates_every_role_and_multi_floor_office(users):
    roles = {u.role for u in users.values()}
    assert roles == {"CLIENT", "FACILITY_MANAGER", "DEPT_POC", "WORKER"}
    harness = users["client.chaitanya"].client_office
    assert harness.label == "Harness-1317"
    assert list(harness.floors.values_list("label", flat=True)) == ["2F", "3F"]


def test_seed_covers_every_status_with_activity(seeded):
    statuses = set(Ticket.objects.values_list("status", flat=True))
    assert statuses == set(TicketStatus.values)
    for ticket in Ticket.objects.all():
        assert ticket.activities.filter(action="CREATED").exists()
        assert ticket.issues.exists()
        # Auto-routing: every issue belongs to the ticket's department.
        assert set(ticket.issues.values_list("department_id", flat=True)) == {ticket.department_id}


def test_seed_is_reproducible(seeded):
    from django.core.management import call_command

    first = list(Ticket.objects.order_by("id").values_list("status", "office__office_number"))
    call_command("seed_demo", reset=True, tickets=24, stdout=open("/dev/null", "w"))
    second = list(Ticket.objects.order_by("id").values_list("status", "office__office_number"))
    assert first == second


def test_ticket_cannot_await_assessment_without_worker(open_ticket):
    with pytest.raises(IntegrityError), transaction.atomic():
        Ticket.objects.filter(pk=open_ticket.pk).update(status=TicketStatus.PENDING_ASSESSMENT)


def test_resolved_ticket_needs_resolved_at(open_ticket):
    with pytest.raises(IntegrityError), transaction.atomic():
        Ticket.objects.filter(pk=open_ticket.pk).update(status=TicketStatus.RESOLVED)


def test_floor_labels_unique_per_office(harness_office):
    with pytest.raises(IntegrityError), transaction.atomic():
        Floor.objects.create(office=harness_office, label="2F")


def test_worker_must_have_department(db):
    with pytest.raises(IntegrityError), transaction.atomic():
        User.objects.create(username="orphan", role=User.Role.WORKER)


def test_ticket_code_format(open_ticket):
    assert open_ticket.code == f"TKT-{1000 + open_ticket.pk}"
