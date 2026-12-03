import pytest
from django.core.management import call_command

from accounts.models import User
from tickets.models import Department, Ticket


@pytest.fixture
def seeded(db):
    """Run the real seed command so tests exercise the same data reviewers see."""
    call_command("seed_demo", tickets=24, stdout=open("/dev/null", "w"))


@pytest.fixture
def users(seeded):
    return {u.username: u for u in User.objects.all()}


@pytest.fixture
def technical(seeded):
    return Department.objects.get(name="Technical")


@pytest.fixture
def harness_office(users):
    return users["client.chaitanya"].client_office


@pytest.fixture
def open_ticket(seeded, harness_office, technical):
    """A fresh Harness ticket in the Technical department, waiting for assignment."""
    return Ticket.objects.filter(office=harness_office, department=technical, status="PENDING_ASSIGNMENT").first()


@pytest.fixture
def api():
    """api(user) -> an authenticated DRF APIClient for that user."""
    from rest_framework.test import APIClient

    def make(user=None):
        client = APIClient()
        if user is not None:
            client.force_authenticate(user)
        return client

    return make


@pytest.fixture(autouse=True)
def celery_eager():
    """Run Celery tasks inline during tests (no Redis needed)."""
    from config.celery import app

    # The app uses namespace="CELERY", so the prefixed key is the one Celery reads.
    app.conf.CELERY_TASK_ALWAYS_EAGER = True
    app.conf.CELERY_TASK_EAGER_PROPAGATES = True
    yield
    app.conf.CELERY_TASK_ALWAYS_EAGER = False
    app.conf.CELERY_TASK_EAGER_PROPAGATES = True


@pytest.fixture(autouse=True)
def local_cache(settings):
    """Tests use an in-memory cache (no Redis needed); cleared so rate limits never leak between tests."""
    from django.core.cache import cache

    settings.CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    cache.clear()
    yield
    cache.clear()
