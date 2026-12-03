"""Production hardening: login rate limit, health check, and demo data large enough to page through."""

from unittest import mock

import pytest
from django.core.management import call_command

from accounts.models import User
from tickets.pagination import TicketPagination
from tickets.services import visible_tickets


@pytest.mark.django_db
def test_login_is_rate_limited_with_the_standard_error_shape(api, seeded):
    client = api()
    for _ in range(20):
        assert client.post("/api/auth/login/", {"username": "client.chaitanya", "password": "wrong"}).status_code == 400
    blocked = client.post("/api/auth/login/", {"username": "client.chaitanya", "password": "UrbanVault@123"})
    assert blocked.status_code == 429
    assert blocked.json()["error"]["code"] == "throttled"


@pytest.mark.django_db
def test_health_reports_ok_when_dependencies_answer(client):
    res = client.get("/health/")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "checks": {"database": "ok", "redis": "ok"}}


@pytest.mark.django_db
def test_health_returns_503_when_redis_is_down(client):
    with mock.patch("config.health.cache.set", side_effect=ConnectionError("redis down")):
        res = client.get("/health/")
    assert res.status_code == 503
    assert res.json()["checks"] == {"database": "ok", "redis": "error"}


@pytest.mark.django_db
def test_default_seed_gives_every_demo_account_more_than_one_page():
    call_command("seed_demo", stdout=open("/dev/null", "w"))  # default size, as reviewers get it
    for user in User.objects.exclude(role=""):
        assert visible_tickets(user).count() > TicketPagination.page_size, user.username
