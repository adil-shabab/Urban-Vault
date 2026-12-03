"""
Notification outbox. Phase 2: the row is recorded; Phase 3 hands it to Celery.
"""

from .models import Notification


def queue_notification(ticket_id, recipient_id, event, message, unique_part):
    key = f"ticket-{ticket_id}-{unique_part}-user-{recipient_id}"
    notification, _ = Notification.objects.get_or_create(
        idempotency_key=key,
        defaults={"ticket_id": ticket_id, "recipient_id": recipient_id, "event": event, "message": message},
    )
    return notification
