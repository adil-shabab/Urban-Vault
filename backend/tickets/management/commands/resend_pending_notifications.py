from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from tickets.models import Notification
from tickets.tasks import send_notification


class Command(BaseCommand):
    help = "Re-queue notifications stuck in PENDING (e.g. Redis was down when they were created)."

    def add_arguments(self, parser):
        parser.add_argument("--older-than", type=int, default=5, help="Minutes since creation.")

    def handle(self, *args, **opts):
        cutoff = timezone.now() - timedelta(minutes=opts["older_than"])
        ids = list(
            Notification.objects.filter(status=Notification.Status.PENDING, created_at__lt=cutoff).values_list(
                "id", flat=True
            )
        )
        for pk in ids:
            send_notification.delay(pk)  # idempotent: already-sent rows are skipped
        self.stdout.write(f"Re-queued {len(ids)} notification(s).")
