"""Phase 3 - Celery notification task: retries, failure handling, idempotency."""

import pytest

from tickets import notifications
from tickets.models import Notification
from tickets.tasks import MAX_RETRIES, backoff_seconds, send_notification


@pytest.fixture
def flaky(monkeypatch):
    """flaky(n): the provider fails the first n calls, then succeeds. Returns the call log."""

    def make(failures):
        calls = []

        def fake_deliver(notification):
            calls.append(notification.pk)
            if len(calls) <= failures:
                raise notifications.DeliveryError("simulated outage")

        monkeypatch.setattr("tickets.tasks.deliver", fake_deliver)
        return calls

    return make


def _assign(api, users, ticket):
    return api(users["poc.dhananjaya"]).post(
        f"/api/tickets/{ticket.pk}/assign-worker/", {"worker": users["worker.prakash"].pk}
    )


def test_assigning_worker_notifies_after_commit(users, api, open_ticket, flaky, django_capture_on_commit_callbacks):
    calls = flaky(0)
    with django_capture_on_commit_callbacks(execute=True) as callbacks:
        assert _assign(api, users, open_ticket).status_code == 200
    assert len(callbacks) == 1  # queued only once the DB transaction committed

    notification = Notification.objects.get(ticket=open_ticket, recipient=users["worker.prakash"])
    assert notification.status == "SENT" and notification.attempts == 1 and notification.sent_at
    assert calls == [notification.pk]


def test_failed_action_queues_nothing(users, api, open_ticket, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True) as callbacks:
        res = api(users["worker.prakash"]).post(f"/api/tickets/{open_ticket.pk}/assessment/", {"outcome": "FULLY_RESOLVED", "comment": "x"})
    assert res.status_code == 404 and callbacks == [] and not Notification.objects.exists()


def _outbox_row(users, ticket, key):
    return Notification.objects.create(
        ticket=ticket, recipient=users["worker.prakash"], event="test", message="hi", idempotency_key=key
    )


def _run_like_worker(notification):
    from config.celery import app

    app.conf.CELERY_TASK_EAGER_PROPAGATES = False  # restored by the celery_eager fixture
    # In eager mode Celery executes each retry inline and re-raises Retry at the top;
    # throw=False mirrors a real worker, which swallows Retry and reschedules.
    send_notification.apply(args=[notification.pk], throw=False)
    notification.refresh_from_db()


def test_transient_failures_are_retried_then_sent(users, open_ticket, flaky):
    calls = flaky(2)
    notification = _outbox_row(users, open_ticket, "retry")
    _run_like_worker(notification)
    assert notification.status == "SENT"
    assert notification.attempts == 3 and len(calls) == 3


def test_gives_up_after_max_retries_and_marks_failed(users, open_ticket, flaky):
    calls = flaky(100)
    notification = _outbox_row(users, open_ticket, "fail")
    _run_like_worker(notification)
    assert notification.status == "FAILED"
    assert notification.attempts == MAX_RETRIES + 1 == len(calls)
    assert "simulated outage" in notification.last_error


def test_duplicate_execution_sends_once(users, open_ticket, flaky):
    calls = flaky(0)
    first = notifications.queue_notification(open_ticket.pk, users["worker.prakash"].pk, "test", "hi", "dup")
    # Same event produced again (e.g. a retried request) -> same row, no new send.
    second = notifications.queue_notification(open_ticket.pk, users["worker.prakash"].pk, "test", "hi", "dup")
    # Same message delivered twice to the worker (acks_late redelivery) -> skipped.
    assert send_notification.apply(args=[first.pk]).get() == "already_sent"

    assert first.pk == second.pk
    assert Notification.objects.filter(idempotency_key=first.idempotency_key).count() == 1
    assert len(calls) == 1


def test_broker_outage_does_not_break_the_user_action(users, api, open_ticket, monkeypatch, django_capture_on_commit_callbacks):
    def broker_down(*args, **kwargs):
        raise ConnectionError("redis unavailable")

    monkeypatch.setattr(send_notification, "delay", broker_down)
    with django_capture_on_commit_callbacks(execute=True):
        assert _assign(api, users, open_ticket).status_code == 200
    assert Notification.objects.get(ticket=open_ticket).status == "PENDING"  # picked up by resend command


def test_backoff_is_exponential_and_capped():
    assert [backoff_seconds(n) for n in range(4)] == [2, 4, 8, 16]
    assert backoff_seconds(10) == 60
