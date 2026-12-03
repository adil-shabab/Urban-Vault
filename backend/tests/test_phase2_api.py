"""Phase 2 - REST API: auth, visibility, the ticket flow, permissions, list features."""

import pytest
from django.db import connection
from django.test.utils import CaptureQueriesContext

from tickets.models import Department, IssueType, Ticket

URL = "/api/tickets/"


def detail(ticket):
    return f"{URL}{ticket.pk}/"


# ---------------------------------------------------------------- auth
def test_login_returns_token_and_role(seeded, api):
    res = api().post("/api/auth/login/", {"username": "client.chaitanya", "password": "UrbanVault@123"})
    assert res.status_code == 200
    assert res.data["token"] and res.data["user"]["role"] == "CLIENT"

    bad = api().post("/api/auth/login/", {"username": "client.chaitanya", "password": "wrong"})
    assert bad.status_code == 400 and bad.data["error"]["code"] == "invalid_credentials"


def test_anonymous_is_rejected_with_error_envelope(seeded, api):
    res = api().get(URL)
    assert res.status_code == 401
    assert res.data["error"]["code"] == "not_authenticated"


# ---------------------------------------------------------------- the full flow from the wireframe
def test_full_ticket_flow(users, api, harness_office):
    client, poc, worker = users["client.chaitanya"], users["poc.dhananjaya"], users["worker.prakash"]
    ac = IssueType.objects.get(name="AC not cooling")
    floor_2f = harness_office.floors.get(label="2F")

    # 1. Client creates -> auto-routed to Technical POC
    res = api(client).post(URL, {"issues": [ac.pk], "floors": [floor_2f.pk], "description": "Warm air"}, format="json")
    assert res.status_code == 201, res.data
    ticket = Ticket.objects.get(pk=res.data["id"])
    assert res.data["status"] == "PENDING_ASSIGNMENT"
    assert res.data["department"]["name"] == "Technical"
    assert res.data["current_assignee"]["id"] == users["poc.dhananjaya"].pk
    assert [a["action"] for a in res.data["activities"]] == ["CREATED", "AUTO_ASSIGNED"]
    assert res.data["allowed_actions"] == ["resolve", "comment"]

    # 2. POC sees "Action Required" and both CTAs
    res = api(poc).get(detail(ticket))
    assert res.data["action_required"] is True
    assert set(res.data["allowed_actions"]) == {"assign_worker", "change_department", "comment"}

    # 3. POC assigns Prakash
    res = api(poc).post(detail(ticket) + "assign-worker/", {"worker": worker.pk})
    assert res.status_code == 200
    assert res.data["status"] == "PENDING_ASSESSMENT"
    assert res.data["current_assignee"]["id"] == users["worker.prakash"].pk

    # 4. Worker submits assessment -> Pending Dept POC Review
    res = api(worker).post(detail(ticket) + "assessment/", {"outcome": "FULLY_RESOLVED", "comment": "Gas refilled"})
    assert res.status_code == 200
    assert res.data["status"] == "PENDING_POC_REVIEW"
    assert res.data["activities"][-1]["to_value"] == "Technician Closed"
    assert res.data["current_assignee"]["id"] == users["poc.dhananjaya"].pk  # back with the POC

    # 5. Client marks resolved -> Closed tab
    res = api(client).post(detail(ticket) + "resolve/")
    assert res.data["status"] == "RESOLVED" and res.data["is_open"] is False
    closed = api(client).get(URL, {"tab": "closed"}).data["results"]
    assert ticket.pk in [t["id"] for t in closed]


def test_change_department_requires_note_and_moves_ownership(users, api, open_ticket):
    poc, it = users["poc.dhananjaya"], Department.objects.get(name="IT")
    url = detail(open_ticket) + "change-department/"

    res = api(poc).post(url, {"department": it.pk, "note": "  "})
    assert res.status_code == 400 and "note" in res.data["error"]["details"]

    res = api(poc).post(url, {"department": it.pk, "note": "Looks like a network switch"})
    assert res.status_code == 200 and res.data["forwarded"] is True
    open_ticket.refresh_from_db()
    assert open_ticket.department == it and open_ticket.status == "PENDING_ASSIGNMENT"
    assert open_ticket.activities.last().comment == "Looks like a network switch"
    # Old POC loses access, new POC gains it
    assert api(poc).get(detail(open_ticket)).status_code == 404
    assert api(users["poc.abdul"]).get(detail(open_ticket)).data["action_required"] is True


# ---------------------------------------------------------------- permissions (backend-enforced)
@pytest.mark.parametrize(
    "username,expected",
    [("worker.prakash", 404), ("client.neha", 404), ("poc.abdul", 404), ("client.chaitanya", 403), ("fm.chandan", 403)],
)
def test_only_department_poc_can_assign(users, api, open_ticket, username, expected):
    res = api(users[username]).post(detail(open_ticket) + "assign-worker/", {"worker": users["worker.prakash"].pk})
    assert res.status_code == expected
    open_ticket.refresh_from_db()
    assert open_ticket.assigned_worker is None


def test_visibility_is_scoped_per_role(users, api):
    for username, field, expected in [
        ("client.chaitanya", "office", users["client.chaitanya"].client_office_id),
        ("poc.dhananjaya", "department", users["poc.dhananjaya"].headed_department.pk),
    ]:
        results = api(users[username]).get(URL, {"page_size": 50}).data["results"]
        assert results and {r[field]["id"] for r in results} == {expected}
    worker = users["worker.prakash"]
    results = api(worker).get(URL, {"page_size": 50}).data["results"]
    assert all(Ticket.objects.get(pk=r["id"]).assigned_worker == worker for r in results)


def test_cannot_assign_worker_from_other_department(users, api, open_ticket):
    res = api(users["poc.dhananjaya"]).post(detail(open_ticket) + "assign-worker/", {"worker": users["worker.sameer"].pk})
    assert res.status_code == 400


# ---------------------------------------------------------------- invalid transitions
def test_invalid_transition_returns_409(users, api, open_ticket):
    poc, worker = users["poc.dhananjaya"], users["worker.prakash"]
    api(poc).post(detail(open_ticket) + "assign-worker/", {"worker": worker.pk})
    api(worker).post(detail(open_ticket) + "assessment/", {"outcome": "PARTIALLY_RESOLVED", "comment": "half done"})

    # Assessing twice is not allowed.
    res = api(worker).post(detail(open_ticket) + "assessment/", {"outcome": "FULLY_RESOLVED", "comment": "again"})
    assert res.status_code == 409
    assert res.data["error"]["code"] == "invalid_transition"

    api(users["client.chaitanya"]).post(detail(open_ticket) + "resolve/")
    res = api(users["client.chaitanya"]).post(detail(open_ticket) + "resolve/")
    assert res.status_code == 409


# ---------------------------------------------------------------- create validation
def test_create_validation(users, api, harness_office):
    client = users["client.chaitanya"]
    ac = IssueType.objects.get(name="AC not cooling")
    wifi = IssueType.objects.get(name="Wi-Fi slow")

    res = api(client).post(URL, {"issues": [ac.pk]}, format="json")
    assert res.status_code == 400 and "floors" in res.data["error"]["details"]  # multi-floor office

    floor = harness_office.floors.first().pk
    res = api(client).post(URL, {"issues": [ac.pk, wifi.pk], "floors": [floor]}, format="json")
    assert res.status_code == 400 and "issues" in res.data["error"]["details"]  # mixed departments

    res = api(users["worker.prakash"]).post(URL, {"issues": [ac.pk]}, format="json")
    assert res.status_code == 403

    fm = users["fm.chandan"]
    res = api(fm).post(URL, {"office": harness_office.pk, "issues": [ac.pk], "floors": [floor]}, format="json")
    assert res.status_code == 400 and "description" in res.data["error"]["details"]  # required for FM

    other_fm_office = users["client.divya"].client_office  # Whitefield, managed by Meera
    res = api(fm).post(URL, {"office": other_fm_office.pk, "issues": [ac.pk], "description": "x"}, format="json")
    assert res.status_code == 400 and "office" in res.data["error"]["details"]


# ---------------------------------------------------------------- list: search, filters, sort, pagination
def test_list_search_filter_sort_paginate(users, api):
    fm = api(users["fm.chandan"])
    page = fm.get(URL, {"tab": "open", "page_size": 5}).data
    assert len(page["results"]) == 5 and page["count"] > 5 and page["next"]
    assert all(t["is_open"] for t in page["results"])

    newest = fm.get(URL, {"ordering": "-created_at"}).data["results"]
    oldest = fm.get(URL, {"ordering": "created_at"}).data["results"]
    assert newest[0]["created_at"] >= newest[-1]["created_at"]
    assert oldest[0]["created_at"] <= oldest[-1]["created_at"]

    found = fm.get(URL, {"search": "cooling", "page_size": 50}).data["results"]
    assert found and all(any("cooling" in i["name"].lower() for i in t["issues"]) for t in found)

    tech = Department.objects.get(name="Technical")
    filtered = fm.get(URL, {"department": tech.pk, "page_size": 50}).data["results"]
    assert filtered and {t["department"]["name"] for t in filtered} == {"Technical"}


def test_list_query_count_is_constant(users, api):
    client = api(users["fm.chandan"])
    with CaptureQueriesContext(connection) as small:
        client.get(URL, {"page_size": 2})
    with CaptureQueriesContext(connection) as large:
        client.get(URL, {"page_size": 20})
    assert len(small) == len(large) <= 6


def test_meta_and_quick_issues(users, api, harness_office):
    data = api(users["client.chaitanya"]).get("/api/meta/").data
    assert data["can_create"] and [o["label"] for o in data["offices"]] == ["Harness-1317"]
    quick = api(users["client.chaitanya"]).get("/api/meta/quick-issues/", {"office": harness_office.pk}).data
    assert 0 < len(quick) <= 5
    worker_meta = api(users["worker.prakash"]).get("/api/meta/").data
    assert worker_meta["can_create"] is False
    assert [d["name"] for d in worker_meta["filter_departments"]] == ["Technical"]


def test_summary_and_waiting_on_me_match_action_required(users, api):
    poc = api(users["poc.dhananjaya"])
    summary = poc.get(URL + "summary/").data
    mine = poc.get(URL, {"waiting_on_me": "true", "page_size": 50}).data
    assert summary["waiting_on_me"] == mine["count"] > 0
    assert all(t["action_required"] for t in mine["results"])
    assert summary["open"] + summary["closed"] == poc.get(URL).data["count"]
    assert api(users["client.chaitanya"]).get(URL + "summary/").data["waiting_on_me"] == 0


def test_dashboard_is_scoped_and_consistent(users, api):
    poc = users["poc.dhananjaya"]
    data = api(poc).get("/api/dashboard/").data
    summary = api(poc).get(URL + "summary/").data
    assert data["open"] == summary["open"] and data["waiting_on_me"] == summary["waiting_on_me"]
    assert len(data["trend"]) == 14
    assert {d["name"] for d in data["open_by_department"]} <= {"Technical"}
    assert sum(d["count"] for d in data["open_by_department"]) == data["open"]
    assert all(a["ticket"]["id"] for a in data["recent_activity"])
    # A client never sees other offices' tickets in the activity feed.
    client = users["client.chaitanya"]
    feed = api(client).get("/api/dashboard/").data["recent_activity"]
    assert all(Ticket.objects.get(pk=a["ticket"]["id"]).office_id == client.client_office_id for a in feed)
