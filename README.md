# Urban Vault – Facility Helpdesk (Ticketing)

A ticketing module for managed office spaces. A **Client POC** or **Facility Manager** raises a ticket, the system
auto-routes it to the **Department POC** that owns the issue type, the POC **assigns a technician** or **forwards it
to another department** (with a note), and the **technician submits an assessment**. Every step is recorded on an
activity timeline, and the client can mark the ticket resolved at any time.

**What you see after signing in:** a role-aware **dashboard** (what's waiting on you, tickets raised over the last
14 days, open tickets by stage and by team, recent activity), a ticket list with one-click views and filters, and a
ticket page with a progress rail, the next step you can take, and the full timeline. Desktop uses a sidebar; phones
get a bottom tab bar with a "Raise a ticket" button. Keyboard shortcuts: `N` new ticket, `/` search, `G` then `D`/`T`
to jump, `?` for the list.

**Design:** follows the Urban Vault brand (urbanvault.in): the UV logo (`urban-vault-logo.svg`, drawn as an inline
SVG so it can be black on white or white on black), black and white with the brand's light section grey, one amber
accent kept for "this needs you", Plus Jakarta Sans, and pill-shaped buttons. Every text colour meets WCAG AA (4.5:1).

**Stack:** Django 5.2 · Django REST Framework · PostgreSQL 16 · Redis 7 · Celery 5 · React 18 · Material UI 6 ·
React Query · Vite · Docker Compose

---

## 1. Quick start (Docker)

Prerequisites: Docker Desktop (or Docker Engine + Compose v2).

```bash
cp .env.example .env
docker compose up --build
```

| What | URL |
|---|---|
| Web app | http://localhost:5173 |
| API | http://localhost:8000/api/ |
| Django admin | http://localhost:8000/admin/ (create a user with `docker compose exec backend python manage.py createsuperuser`) |

On first start the backend waits for PostgreSQL, applies migrations and seeds demo data automatically
(`RUN_MIGRATIONS=1`). The Celery worker starts once the backend is healthy.

Useful commands:

```bash
docker compose exec backend python manage.py migrate                 # migrations
docker compose exec backend python manage.py seed_demo --reset       # recreate demo data
docker compose exec backend pytest                                   # backend tests
docker compose exec frontend npm test                                # frontend tests
docker compose logs -f worker                                        # watch notifications / retries
docker compose exec backend python manage.py resend_pending_notifications
```

### Running without Docker

Requires Python 3.12, Node 20+, PostgreSQL and Redis running locally.

```bash
# .env: set POSTGRES_HOST=localhost and REDIS_URL=redis://localhost:6379/0
python3.12 -m venv .venv && .venv/bin/pip install -r backend/requirements-dev.txt
cd backend
../.venv/bin/python manage.py migrate && ../.venv/bin/python manage.py seed_demo
../.venv/bin/python manage.py runserver                       # API on :8000
../.venv/bin/celery -A config worker -l info --pool threads   # macOS: use --pool threads (prefork + fork is unreliable on macOS)
cd ../frontend && npm install && npm run dev                  # UI on :5173
```

## 2. Demo accounts

All seeded accounts use the password **`UrbanVault@123`**. The login screen also lists them as one-click buttons
(this still performs a real username/password login).

| Role | Username | Notes |
|---|---|---|
| Client POC | `client.chaitanya` | Harness-1317, **two floors (2F, 3F)** → floor picker appears |
| Client POC | `client.neha`, `client.arjun`, `client.divya` | Nimbus Labs (1 floor), Orbit Fintech (3 floors), Kite Health |
| Facility Manager | `fm.chandan` | Manages UV Koramangala + UV Indiranagar |
| Facility Manager | `fm.meera` | Manages UV Whitefield |
| Department POC | `poc.dhananjaya` (Technical), `poc.abdul` (IT), `poc.lakshmi` (Housekeeping) | |
| Worker / Technician | `worker.prakash`, `worker.ravi` (Technical), `worker.sameer` (IT), `worker.manju` (Housekeeping) | |

The seed creates 120 tickets across all statuses (fixed random seed, so it is reproducible). That is enough for
every demo account, technicians included, to have more than one page (10 per page) and to see every filter,
search and sort working; a test checks this.

**Suggested walkthrough:** Chaitanya → *Create New Ticket* (AC not cooling, 2F) → switch to Dhananjaya → *Assign
Worker* (Prakash) → switch to Prakash → *Submit Assessment* → status becomes *Pending Department POC Review*.

## 3. Environment variables

See `.env.example` (never commit `.env`).

| Variable | Purpose |
|---|---|
| `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DJANGO_ALLOWED_HOSTS` | Standard Django settings |
| `POSTGRES_DB/USER/PASSWORD/HOST/PORT` | Database connection (`HOST=db` in Compose) |
| `REDIS_URL` | Celery broker |
| `NOTIFICATION_FAILURE_RATE` | 0–1 probability that the simulated notification provider fails (default in `.env.example`: 0.3, to show retries in the worker log) |
| `DEMO_MODE` | Exposes `/api/auth/demo-accounts/` for the login switcher |
| `CORS_ALLOWED_ORIGINS`, `VITE_API_BASE_URL` | Frontend ↔ API wiring |
| `RUN_MIGRATIONS` | Set by Compose on the backend container: migrate + seed on start |

## 4. Architecture

```
React (Vite, MUI, React Query) ──HTTP/JSON, token auth──▶ Django + DRF
                                                            │  service layer (state machine, permissions,
                                                            │  transaction + row lock, activity log)
                                                            ├──▶ PostgreSQL
                                                            └──(on_commit)──▶ Redis ──▶ Celery worker
                                                                                         (notifications, retries)
```

**Backend layout**

| Path | Responsibility |
|---|---|
| `tickets/services.py` | **All business rules**: visibility per role, the state machine (`TRANSITIONS`), per-action permission checks, `allowed_actions`, each mutation in one transaction |
| `tickets/views.py` | Thin DRF views: validate input → call a service → serialize |
| `tickets/serializers.py` | Read shapes (list/detail) and input validation |
| `tickets/notifications.py`, `tickets/tasks.py` | Notification outbox + Celery task |
| `config/exceptions.py` | One error format for every failure |
| `tickets/management/commands/seed_demo.py` | Reproducible demo data |

**Frontend layout:** `api/` (fetch wrapper + React Query hooks), `auth/` (token session), `pages/` (Login, TicketList,
TicketDetail), `components/` (CreateTicketDialog, TicketActions CTA panel, ActivityTimeline, CommentBox…).

## 5. Data model

| Model | Key fields / notes |
|---|---|
| `User` (custom) | `role` ∈ CLIENT / FACILITY_MANAGER / DEPT_POC / WORKER, `designation`, `client_office` (clients), `department` (workers/POCs). **Check constraints**: client ⇒ office, worker ⇒ department |
| `Property` | Building; `facility_manager` FK |
| `Client`, `ClientOffice`, `Floor` | Office = client × property × office number (unique per property); floors unique per office |
| `Department` | `poc` (one-to-one) |
| `IssueType` | Belongs to one department → this drives auto-routing |
| `Ticket` | `office`, `created_by`, `department` (current owner), `assigned_worker`, M2M `issues` / `floors`, `status`, timestamps. **Check constraints**: a worker is required in assessment/review states; `resolved_at` is set iff resolved. **Index** `(status, -created_at)` for the list query |
| `TicketActivity` | Append-only audit log: actor (NULL = System), action, from → to, comment. Index `(ticket, created_at)` |
| `Assessment` | Worker's outcome (Fully / Partially resolved / Suggest change) + comment |
| `Notification` | Outbox row: `idempotency_key` (unique), status, attempts, last_error |

## 6. API

All endpoints are under `/api/`, use `Authorization: Token <token>` and return errors as
`{"error": {"code", "message", "details"}}`.

| Method | Endpoint | Who | Notes |
|---|---|---|---|
| POST | `/auth/login/` | anyone | `{username, password}` → `{token, user}` |
| POST | `/auth/logout/` · GET `/auth/me/` | authenticated | |
| GET | `/auth/demo-accounts/` | anyone (DEMO_MODE) | Usernames for the switcher |
| GET | `/tickets/` | all roles (scoped) | `tab=open\|closed`, `search`, `client`, `department`, `facility_manager`, `status`, `ordering=created_at\|-created_at`, `page`, `page_size` (≤50) |
| POST | `/tickets/` | Client, FM | `{office?, issues[], floors[], description}` → auto-routed |
| GET | `/tickets/{id}/` | scoped | Includes `allowed_actions`, `activities`, `assessments` |
| POST | `/tickets/{id}/assign-worker/` | current dept POC | `{worker}` |
| POST | `/tickets/{id}/change-department/` | current dept POC | `{department, note}` (note required) |
| POST | `/tickets/{id}/assessment/` | assigned worker | `{outcome, comment}` |
| POST | `/tickets/{id}/resolve/` | client of the office | |
| POST | `/tickets/{id}/comments/` | anyone who can see it | `{text}` |
| GET | `/tickets/{id}/assignable-workers/` | current dept POC | |
| GET | `/tickets/summary/` | scoped | Open / closed / waiting-on-me counts and counts per status |
| GET | `/dashboard/` | scoped | Dashboard aggregates: counts, 14-day trend, open by stage/team, top issues, average fix time, recent activity |
| GET | `/meta/` · `/meta/quick-issues/?office=` | authenticated | Dropdown options (scoped) and the most frequent issues for an office |

Status codes: `400` validation, `401` not logged in, `403` visible but not allowed, `404` not visible to you
(no information leak), `409 invalid_transition` for actions not allowed in the current state, `429 throttled`
after 20 login attempts a minute from one address (counted in Redis, so the limit holds across web processes).

`GET /health/` (outside `/api/`, no auth) checks PostgreSQL and Redis: `200 {"status":"ok"}` or `503` naming the
failed dependency. The Compose healthcheck uses it, and a load balancer would too.

## 7. Ticket state machine

| From | Action | Allowed for | To |
|---|---|---|---|
| — | create | Client (own office), FM (offices in their properties) | Pending Technician Assignment (routed to the issue's department POC) |
| Pending Technician Assignment / Pending POC Review | assign worker | POC of the ticket's current department | Pending Technician Assessment |
| Pending Technician Assignment / Pending POC Review | change department (+note) | POC of the current department | Pending Technician Assignment (new department, worker cleared) |
| Pending Technician Assessment | submit assessment | the assigned worker | Pending Department POC Review |
| any open status | mark resolved | client of the office | Resolved (Closed tab) |

The frontend renders buttons only from `allowed_actions` returned by the API; the backend re-checks everything.

## 8. Engineering depth (chose two, plus extras)

1. **Audit / history** – every change writes a `TicketActivity` row (actor, action, from → to, comment, timestamp);
   this powers the All / Actions / Comments timeline.
2. **Database transactions for multi-step writes** – each action runs in `transaction.atomic()`, takes
   `SELECT … FOR UPDATE` on the ticket, re-checks permission and state *after* locking, then writes the ticket and its
   activity together. Two POCs clicking at the same time cannot both succeed; the second gets a 409.

Also done: **query optimisation** (`select_related`/`prefetch_related`; a test asserts the list query count does not
grow with page size) and **structured logging** of key actions and notification attempts (IDs only, no personal data).

## 9. Celery / Redis design

* **What:** when a ticket is routed, assigned, forwarded or assessed, the person who must act next gets a
  (simulated) notification.
* **When:** the service calls `transaction.on_commit(...)`, so a task is only queued if the DB change actually
  committed; the worker never sees uncommitted data, and a failed action queues nothing.
* **Outbox + idempotency:** each event creates a `Notification` row with a unique key
  (`ticket-<id>-<event>-<activity id>-user-<id>`). Producing the same event twice reuses the row. The task locks the
  row and **skips it if already SENT**, so duplicate execution (acks_late redelivery after a worker crash, a duplicate
  publish, or the resend command) does not send twice. A real provider would also get the key as its dedupe key,
  which covers the remaining "crashed after the provider call but before the commit" window.
* **Retries:** transient provider errors are retried with exponential backoff (2s, 4s, 8s, 16s). After 4 retries
  the row is marked **FAILED** with `last_error` (visible in admin) instead of disappearing.
* **Broker down:** the user's action still succeeds; the row stays PENDING and
  `manage.py resend_pending_notifications` re-queues it (could be a Celery beat / cron job in production).

## 10. Assumptions (where the brief / wireframe was silent)

* **One ticket = one department.** Issues are multi-select, but all selected issues must belong to the same
  department so the ticket has one clear owner; mixed selections get a validation error asking for separate tickets.
* **All three assessment outcomes** move the ticket to *Pending Department POC Review* (as in the wireframe) and are
  stored with the comment. From that state the POC can **re-assign** a worker or **change department**, which is
  how "partially resolved" and "suggest change" are acted on.
* After a POC forwards a ticket, it leaves their list (visibility = tickets currently in my department). The
  activity log keeps the full history.
* **Mark Resolved** is available to the client of the office (as shown in the wireframe). FMs cannot resolve.
* **Comments** are allowed for anyone who can see the ticket, including on closed tickets.
* **Floors:** required when the office has more than one floor; auto-filled when there is only one.
* **Description** is optional for clients and required for Facility Managers (asterisk in the wireframe).
* **Quick issues** = the 5 most frequent issue types in that office's ticket history.
* Ticket IDs are shown as `#TKT-<1000 + id>`.
* Notifications are simulated (DB row + log line); no real email/SMS.

## 11. Testing

```bash
cd backend && ../.venv/bin/pytest         # 40 tests (or: docker compose exec backend pytest)
cd frontend && npm test                   # 32 tests (or: docker compose exec frontend npm test)
```

**CI:** `.github/workflows/ci.yml` runs on every push and pull request: backend tests against real PostgreSQL
and Redis service containers, a missing-migration check (`makemigrations --check`), then the frontend tests and
production build.

| Area | Examples |
|---|---|
| Business rules / invalid transitions | full create→assign→assess→resolve flow; assessing twice → 409; resolving twice → 409 |
| Authorization | only the current department POC can assign (403/404 for every other role); per-role list scoping; worker from another department rejected |
| Celery | queued only after commit; retried then sent; marked FAILED after max retries; duplicate execution sends once; broker outage doesn't break the action |
| Data / constraints | DB check constraints, reproducible seed, every demo account gets more than one page, constant query count on the list |
| Hardening | login rate limit returns 429 in the standard error shape; health check 200, and 503 when Redis is down |
| Frontend | CTA panel follows `allowed_actions`; create form validation; floors only for multi-floor offices; no double submit; API error handling; timeline tabs; dashboard per role; navigation per role; keyboard shortcuts (and not while typing); recently viewed |
| Accessibility | axe-core in the test suite (structure, landmarks, headings, labels). In a real browser, axe-core was run on login, dashboard, ticket list, "waiting on you" and ticket page for all 4 roles at 1440px and 390px (34 checks): 0 violations, no horizontal overflow, no console errors. Status text colours meet WCAG AA 4.5:1; status is never shown by colour alone (icon + label). Skip link, visible focus ring, reduced-motion respected |

## Live deployment (CI/CD)

**Live demo: http://168.144.26.164** (demo accounts on the sign-in page). Full details:
[docs/DIGITALOCEAN_DEPLOYMENT_NOTE.md](docs/DIGITALOCEAN_DEPLOYMENT_NOTE.md).

The demo runs on a DigitalOcean droplet and deploys itself on every push to `main`
(`.github/workflows/deploy.yml`):

1. **Test:** the CI workflow (backend on Postgres + Redis, migration check, frontend tests and build).
2. **Build:** backend and frontend Docker images, tagged with the commit SHA, pushed to GitHub Container Registry.
3. **Deploy:** copies `deploy/` to the server over SSH and runs `deploy/deploy.sh`: pull images, `docker compose up -d`
   (migrations run on start), then fail the pipeline unless `/health/` answers.

Production stack (`deploy/docker-compose.prod.yml`): Caddy (entry point; automatic HTTPS once a domain is set) →
nginx serving the built React app, and gunicorn for `/api`, `/admin` and `/health/`; PostgreSQL, Redis and the
Celery worker on the same Docker network. Static admin files are served by WhiteNoise. Server settings live in
`~/urban-vault/.env` on the droplet (template: `deploy/env.production.example`); repository secrets hold only the SSH
details. Roll back by re-running the Deploy workflow on an earlier commit.

## 12. Deploying on AWS (plan)

The full AWS deployment note (architecture, services, secrets, static/media, Celery worker, scaling, CI/CD,
monitoring, failure recovery and cost) is in [docs/AWS_DEPLOYMENT_NOTE.md](docs/AWS_DEPLOYMENT_NOTE.md). Summary:


* **Compute:** the same backend image on **ECS Fargate** as two services: `web` (gunicorn behind an
  **Application Load Balancer**, HTTPS via ACM) and `worker` (Celery). Each scales on its own (web on CPU/requests,
  worker on queue depth). Migrations run as a one-off ECS task in the deploy pipeline, not on container start.
* **Database:** **RDS for PostgreSQL** (Multi-AZ, automated backups, private subnets).
* **Redis:** **ElastiCache for Redis** as the Celery broker (private subnet, TLS). SQS is an alternative broker.
* **Frontend:** `npm run build` → **S3 + CloudFront**, with `/api/*` routed to the ALB.
* **Static/media:** Django static files on S3/CloudFront (or WhiteNoise); uploads (if added) on S3.
* **Secrets:** **AWS Secrets Manager / SSM Parameter Store** injected as ECS task env vars; nothing in the image.
* **CI/CD:** GitHub Actions → run tests → build and push to **ECR** → migrate task → rolling ECS deploy.
* **Monitoring:** CloudWatch logs and alarms (5xx rate, latency, queue depth, FAILED notifications), Sentry for
  exceptions, a periodic job for `resend_pending_notifications`.
* **Security:** security groups so only the ALB reaches web, and only ECS tasks reach RDS/Redis; `DEBUG=false`,
  `DEMO_MODE=false`, strict `ALLOWED_HOSTS`/CORS.

## 13. Limitations and what I'd improve with more time

* Token auth stored in `localStorage` for simplicity; in production, prefer HttpOnly cookie sessions or short-lived
  JWTs with refresh tokens, plus CSRF protection.
* No real notification channel (email/SMS/push) and no in-app notification centre.
* No SLA timers, priorities, attachments (photos of the issue) or ticket reopening.
* The POC review step ends the flow as the wireframe says; a real product would let the POC close/verify with the client.
* Frontend is JavaScript; TypeScript and an E2E suite (Playwright) would add safety.
* Prefork Celery is unreliable on macOS (fork safety); use `--pool threads` locally. Docker/Linux uses prefork.
* `docker compose up` was not run on the development machine (Docker was not installed). Each piece was verified
  natively: migrations and seed via the entrypoint script, API, a real Celery worker with retries, and the UI flow in
  a browser.

## Screenshots

| | |
|---|---|
| ![Sign in with one-click demo accounts](docs/screenshots/1-login.png) | ![Department head dashboard](docs/screenshots/2-dashboard-department-head.png) |
| Sign in, with one-click demo accounts | Dashboard (department head) |
| ![Ticket list with views, search, filters and sort](docs/screenshots/3-ticket-list.png) | ![Ticket page with the next step](docs/screenshots/4-ticket-assign-or-forward.png) |
| Ticket list: views, search, filters, sort | Ticket page: assign a technician or forward |
| ![Raise a ticket](docs/screenshots/5-raise-ticket.png) | ![Technician on a phone](docs/screenshots/6-mobile-technician.png) |
| Raise a ticket (client, two floors) | Technician on a phone |

## 14. Time spent and AI tools

* **Time spent:** about 5 hours, within the 9-hour timebox: data model and API, Celery task, frontend, tests,
  Docker setup and this README.
* **AI tools used:** I used Claude Code as a coding assistant for scaffolding, boilerplate, tests and README drafts.
  I set the requirements and the order of work, reviewed and adjusted the output, ran the test suites and checked
  every role's flow in the browser. I can explain, debug and change any part of the code.
