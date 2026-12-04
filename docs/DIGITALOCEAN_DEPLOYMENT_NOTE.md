# DigitalOcean Deployment Note

The helpdesk is **deployed and running** on a DigitalOcean droplet, and it deploys itself through GitHub Actions on
every push to `main`.

**Live demo:** http://168.144.26.164 (demo accounts are on the sign-in page; password `UrbanVault@123`)
**Health check:** http://168.144.26.164/health/

This is a deliberately small, single-server demo setup. The production design for scale is in
[AWS_DEPLOYMENT_NOTE.md](AWS_DEPLOYMENT_NOTE.md).

## 1. Server

| Item | Value |
|---|---|
| Provider / region | DigitalOcean, Bangalore (BLR1) |
| Droplet | Basic, 1 vCPU, 512 MB RAM, 10 GB SSD, plus a 2 GB swap file |
| OS | Ubuntu 24.04 LTS |
| Software | Docker and Docker Compose only; everything else runs in containers |
| Access | SSH key only (a dedicated ed25519 key for this project) |

## 2. What runs on the droplet

`deploy/docker-compose.prod.yml` starts six containers on one private Docker network:

```
Internet ──► :80 / :443  Caddy ──┬── /api/*, /admin/*, /static/*, /health/ ──► backend (gunicorn + Django)
                                 └── everything else ─────────────────────────► frontend (nginx + React build)

backend ──► db (PostgreSQL 16)      backend ──► redis (Redis 7)      worker (Celery) ──► redis, db
```

| Container | Image | Role |
|---|---|---|
| `caddy` | `caddy:2-alpine` | Single public entry point and reverse proxy; obtains and renews HTTPS certificates automatically once a domain is configured |
| `frontend` | built in CI (`frontend/Dockerfile.prod`) | nginx serving the production React build; single-page-app fallback, long cache for hashed assets |
| `backend` | built in CI (`backend/Dockerfile`) | gunicorn running Django/DRF; WhiteNoise serves admin static files; migrates the database (and seeds demo data the first time) on start |
| `worker` | same image as backend | Celery worker for notifications (retries, idempotency) |
| `db` | `postgres:16-alpine` | Data on a named Docker volume (`pgdata`), so it survives container restarts and redeploys |
| `redis` | `redis:7-alpine` | Celery broker and Django cache (login rate limit) |

Only Caddy publishes ports (80 and 443). PostgreSQL, Redis and gunicorn are reachable only inside the Docker network.
Every container has `restart: unless-stopped`, so the app comes back by itself after a crash or a reboot.

**Tuned for 512 MB RAM:** PostgreSQL with `shared_buffers=32MB` and 30 connections, gunicorn with 2 workers × 2
threads that recycle every ~500 requests, and a single-process (`solo`) Celery worker. With 2 GB swap, the whole
stack uses about 270 MB RAM plus some swap.

## 3. CI/CD pipeline (`.github/workflows/deploy.yml`)

Every push to `main` runs three stages; each runs only if the previous one passed:

1. **Test** (reuses `ci.yml`): backend tests against real PostgreSQL and Redis service containers, a
   missing-migration check, frontend tests and production build.
2. **Build:** backend and frontend Docker images, tagged with the **Git commit SHA**, pushed to **GitHub Container
   Registry** (with layer caching).
3. **Deploy:** copies `deploy/` (compose file, Caddyfile, deploy script) to the droplet over SSH and runs
   `deploy/deploy.sh`, which:
   - logs in to the registry with the job's short-lived token,
   - pulls the new images and runs `docker compose up -d` (database migrations run as the backend starts),
   - waits for `/health/` (PostgreSQL and Redis both answering) and **fails the pipeline** if the app doesn't become healthy.

Nothing is built on the server; it only pulls tested images. All GitHub Actions are pinned to exact commit SHAs
(Dependabot keeps them up to date), because the deploy steps handle the SSH key.

## 4. Configuration and secrets

| Where | What |
|---|---|
| **GitHub repository secrets** | `SERVER_HOST`, `SERVER_USER`, `SSH_PRIVATE_KEY`: only what the pipeline needs to reach the server |
| **`~/urban-vault/.env` on the droplet** (permissions 600, never in Git) | `DJANGO_SECRET_KEY` and `POSTGRES_PASSWORD` (randomly generated on the server), `DJANGO_DEBUG=false`, `DJANGO_ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `DEMO_MODE` |
| **Template in Git** | `deploy/env.production.example` (no real values) |

Production settings applied when `DEBUG` is off: proxy-aware HTTPS detection, `nosniff`, `X-Frame-Options: DENY`,
trusted CSRF origins, and secure cookies when `HTTPS_ENABLED=true`.

## 5. Operating it

```bash
ssh -i ~/.ssh/urban_vault_digitalocean root@168.144.26.164

docker ps                                  # all six containers; backend, db and redis show (healthy)
docker logs -f urban-vault-backend-1       # API requests
docker logs -f urban-vault-worker-1        # Celery notifications, retries and failures
free -h                                    # memory and swap
```

| Task | How |
|---|---|
| Deploy a change | `git push` to `main` |
| Redeploy or roll back | GitHub → Actions → Deploy → **Run workflow** (on an older commit to roll back); images are tagged by commit |
| Reset demo data | `docker exec urban-vault-backend-1 python manage.py seed_demo --reset` |
| Re-queue stuck notifications | `docker exec urban-vault-backend-1 python manage.py resend_pending_notifications` |
| Back up the database | `docker exec urban-vault-db-1 pg_dump -U urbanvault urbanvault > backup.sql` (or enable DigitalOcean droplet backups) |

## 6. Failure handling

| Failure | What happens |
|---|---|
| A container crashes | Docker restarts it (`restart: unless-stopped`) |
| Droplet reboots | All containers start again automatically; data is on the `pgdata` volume |
| Bad release | The deploy job fails on the health check and the pipeline goes red; roll back by redeploying the previous commit |
| Redis down | User actions still succeed; notifications wait as `PENDING` and are re-queued by `resend_pending_notifications` |
| Notification provider down | Retries with backoff, then `FAILED` with `last_error` for review |

## 7. Known limits of this demo setup

- **HTTP only**, because there is no domain. With a domain: point an A record to the droplet, set
  `SITE_ADDRESS=your.domain` and `HTTPS_ENABLED=true` in `.env`, and Caddy obtains a Let's Encrypt certificate automatically.
- **Single server:** no redundancy, and everything shares 512 MB RAM, so it's fine for a demo, not for production traffic.
- **No automated database backups** are configured (the command above, or DigitalOcean backups, would add them).
- **SSH as root** for simplicity; a production server would use a non-root deploy user, a DigitalOcean Cloud
  Firewall (22 from known IPs, 80/443 public) and unattended security upgrades.

## 8. Upgrading on DigitalOcean (if it outgrew the droplet)

The same images move to managed DigitalOcean services without code changes:

- **Managed PostgreSQL** and **Managed Redis (Valkey)** instead of containers (daily backups, failover).
- **App Platform** or **DOKS (Kubernetes)** for the web and worker containers, scaled independently.
- **Spaces + CDN** for the frontend build and any uploads.
- A **Load Balancer** with a managed certificate, and **Monitoring** alerts on CPU, memory and disk.
