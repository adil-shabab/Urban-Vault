import logging

from celery import shared_task
from django.db import transaction
from django.utils import timezone

from .models import Notification
from .notifications import DeliveryError, deliver

logger = logging.getLogger("tickets.tasks")

MAX_RETRIES = 4


def backoff_seconds(retries):
    """Exponential backoff: 2s, 4s, 8s, 16s (capped at 60s)."""
    return min(2 ** (retries + 1), 60)


@shared_task(bind=True, max_retries=MAX_RETRIES, acks_late=True)
def send_notification(self, notification_id):
    """
    Deliver one notification. Safe to run more than once for the same id:
      * the row is locked (SELECT ... FOR UPDATE) so two workers can't send it concurrently;
      * a row that is already SENT is skipped.
    Transient provider errors are retried with exponential backoff; after
    MAX_RETRIES the row is marked FAILED (visible in admin) instead of being lost.
    """
    with transaction.atomic():
        notification = Notification.objects.select_for_update().filter(pk=notification_id).first()
        if notification is None:
            logger.warning("notification_missing id=%s", notification_id)
            return "missing"
        if notification.status == Notification.Status.SENT:
            logger.info("notification_skip_already_sent id=%s", notification_id)
            return "already_sent"

        notification.attempts += 1
        try:
            deliver(notification)
        except DeliveryError as exc:
            notification.last_error = str(exc)[:255]
            final = self.request.retries >= self.max_retries
            notification.status = Notification.Status.FAILED if final else Notification.Status.PENDING
            notification.save(update_fields=["attempts", "last_error", "status"])
            if final:
                logger.error("notification_failed id=%s attempts=%s", notification_id, notification.attempts)
                return "failed"
            countdown = backoff_seconds(self.request.retries)
            logger.warning(
                "notification_retry id=%s attempt=%s next_in=%ss error=%s",
                notification_id,
                notification.attempts,
                countdown,
                exc,
            )
        else:
            notification.status = Notification.Status.SENT
            notification.sent_at = timezone.now()
            notification.last_error = ""
            notification.save(update_fields=["attempts", "status", "sent_at", "last_error"])
            return "sent"

    # Retry outside the transaction so the attempt count above is committed first.
    raise self.retry(exc=DeliveryError(notification.last_error), countdown=countdown)
