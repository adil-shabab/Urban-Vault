"""
Notification outbox + simulated delivery channel.

Flow:  service action --(transaction.on_commit)--> queue_notification()
        -> Notification row (unique idempotency_key)  -> send_notification.delay(id)
        -> Celery worker -> deliver() with retries.

Why an outbox row?
  * The unique `idempotency_key` means the same business event can never
    produce two notifications, even if the producer code runs twice.
  * The task can check `status == SENT` and skip, so a re-delivered Celery
    message (acks_late + worker crash, or a duplicate publish) is harmless.
  * If Redis is down when we publish, the row stays PENDING and
    `manage.py resend_pending_notifications` re-queues it later.
"""

import logging
import random

from django.conf import settings

from .models import Notification

logger = logging.getLogger("tickets.notifications")


class DeliveryError(Exception):
    """Transient failure of the (simulated) notification provider."""


def deliver(notification):
    """Pretend to call an email/SMS/push provider. Fails randomly to demonstrate retries."""
    if random.random() < settings.NOTIFICATION_FAILURE_RATE:
        raise DeliveryError("provider timeout (simulated)")
    # A real provider would receive notification.idempotency_key as its dedupe key.
    logger.info(
        "notification_delivered id=%s key=%s recipient=%s event=%s",
        notification.pk,
        notification.idempotency_key,
        notification.recipient_id,
        notification.event,
    )


def queue_notification(ticket_id, recipient_id, event, message, unique_part):
    from .tasks import send_notification

    key = f"ticket-{ticket_id}-{unique_part}-user-{recipient_id}"
    notification, created = Notification.objects.get_or_create(
        idempotency_key=key,
        defaults={"ticket_id": ticket_id, "recipient_id": recipient_id, "event": event, "message": message},
    )
    if not created and notification.status == Notification.Status.SENT:
        return notification
    try:
        send_notification.delay(notification.pk)
    except Exception:  # broker unavailable: the user's action must still succeed
        logger.exception("notification_enqueue_failed id=%s (left PENDING for resend)", notification.pk)
    return notification
