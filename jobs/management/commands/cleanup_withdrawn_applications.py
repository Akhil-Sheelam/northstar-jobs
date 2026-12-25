from datetime import timedelta

from django.core.management.base import BaseCommand
from django.utils import timezone

from jobs.models import Application


RETENTION_DAYS = 30


class Command(BaseCommand):
    help = "Delete withdrawn applications older than 30 days and their status history."

    def handle(self, *args, **options):
        cutoff = timezone.now() - timedelta(days=RETENTION_DAYS)
        expired = Application.objects.filter(
            status="withdrawn",
            updated_at__lt=cutoff,
        )
        count = expired.count()
        expired.delete()
        self.stdout.write(
            self.style.SUCCESS(
                f"Deleted {count} withdrawn application(s) older than {RETENTION_DAYS} days."
            )
        )
