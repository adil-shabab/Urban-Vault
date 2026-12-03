"""Fixes from the full-app review (role/permission edge cases)."""

from accounts.models import User

PASSWORD = "UrbanVault@123"


def test_account_without_a_helpdesk_role_cannot_sign_in(seeded, api):
    # e.g. an admin made with `createsuperuser`: it may use /admin/, not the helpdesk app.
    User.objects.create_superuser("admin", "admin@example.com", PASSWORD)
    res = api().post("/api/auth/login/", {"username": "admin", "password": PASSWORD})
    assert res.status_code == 403
    assert res.data["error"]["code"] == "no_helpdesk_role"
    assert "token" not in res.data


def test_deactivated_technician_is_not_offered_or_assignable(users, api, open_ticket):
    poc = open_ticket.department.poc
    worker = User.objects.filter(role=User.Role.WORKER, department=open_ticket.department).first()
    worker.is_active = False
    worker.save()

    offered = api(poc).get(f"/api/tickets/{open_ticket.id}/assignable-workers/").data
    assert worker.id not in [w["id"] for w in offered]

    res = api(poc).post(f"/api/tickets/{open_ticket.id}/assign-worker/", {"worker": worker.id})
    assert res.status_code == 400
    open_ticket.refresh_from_db()
    assert open_ticket.assigned_worker_id is None


def test_ticket_payloads_do_not_expose_usernames(users, api, open_ticket):
    client = users["client.chaitanya"]
    detail = api(client).get(f"/api/tickets/{open_ticket.id}/").data
    people = [detail["created_by"], detail["current_assignee"], detail["department_poc"], detail["facility_manager"]]
    people += [a["actor"] for a in detail["activities"] if a["actor"]]
    assert all("username" not in p for p in people)
    listed = api(client).get("/api/tickets/").data["results"][0]
    assert "username" not in listed["created_by"] and "username" not in listed["current_assignee"]
