# AWS Deployment Note

How I would run the Urban Vault Helpdesk in production on AWS. A live AWS deployment was not required; the
same Docker images already run live on DigitalOcean (see [DIGITALOCEAN_DEPLOYMENT_NOTE.md](DIGITALOCEAN_DEPLOYMENT_NOTE.md)),
so this plan reuses them unchanged.

## 1. Architecture

```
                    Route 53 (DNS)
                          │
                    CloudFront (HTTPS, ACM certificate, WAF)
                 ┌────────┴─────────────────────┐
         /* (React build)                  /api/*, /admin/*, /static/*
                 │                              │
           S3 bucket (private,          Application Load Balancer (private targets)
           Origin Access Control)               │
                                      ECS Fargate service: web (gunicorn)  ── 2+ tasks, 2 AZs
                                                │
                     ┌──────────────────────────┼─────────────────────────┐
                     │                          │                         │
          RDS PostgreSQL (Multi-AZ)   ElastiCache Redis (TLS)   ECS Fargate service: worker (Celery)
                 private subnets          private subnets           1+ tasks, same image as web
```

All application components live in **private subnets** of one VPC across two Availability Zones. Only CloudFront
and the ALB are public. Fargate tasks reach ECR, Secrets Manager and CloudWatch through VPC endpoints (or a NAT
gateway).

## 2. Services used

| Concern | AWS service | Notes |
|---|---|---|
| Container registry | **ECR** | Backend image (gunicorn + Celery) tagged with the Git commit SHA; image scanning on push |
| API | **ECS Fargate** service `web` | gunicorn behind the **ALB**; health check on `/health/` (checks PostgreSQL and Redis, returns 503 on failure) |
| Background jobs | **ECS Fargate** service `worker` | Same image, command `celery -A config worker` |
| Database | **RDS for PostgreSQL 16** | Multi-AZ, automated backups (7–14 days) with point-in-time recovery, encryption at rest, deletion protection |
| Broker and cache | **ElastiCache for Redis 7** | Celery broker and Django cache (login rate limit); TLS in transit, auth token, Multi-AZ replica |
| Frontend | **S3 + CloudFront** | `npm run build` output; long cache for hashed `/assets/`, no-cache for `index.html` |
| DNS and TLS | **Route 53 + ACM** | Free managed certificates on CloudFront and the ALB |
| Secrets | **Secrets Manager / SSM Parameter Store** | Injected into ECS tasks as environment variables |
| Logs and metrics | **CloudWatch** | Container logs, metrics, alarms, dashboards |
| Edge protection | **AWS WAF** | Managed rule sets and a rate-based rule on `/api/auth/login/` |

## 3. Configuration and secret management

- The app reads all configuration from **environment variables** (as it does today with `.env`); nothing secret is
  baked into images or committed to Git.
- **Secrets** (`DJANGO_SECRET_KEY`, `POSTGRES_PASSWORD`, Redis auth token) live in **Secrets Manager**, with
  automatic rotation for the RDS password. Non-secret settings (`DJANGO_ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`,
  `LOG_LEVEL`) live in **SSM Parameter Store**.
- ECS task definitions reference them by ARN; the **task execution role** may read only those specific secrets.
- Production values: `DJANGO_DEBUG=false`, `DEMO_MODE=false` (hides the demo account switcher), `HTTPS_ENABLED=true`
  (secure cookies), strict `ALLOWED_HOSTS` and CSRF origins.
- Separate AWS accounts or environments for **staging** and **production**, each with its own secrets.

## 4. Static and media files

- **React app:** built in CI and uploaded to S3, served by CloudFront. The deploy invalidates `index.html` only;
  hashed assets are immutable.
- **Django static files** (admin CSS/JS): served by **WhiteNoise** from the web container (already configured), cached by
  CloudFront under `/static/*`. At larger scale, `collectstatic` to S3 with `django-storages`.
- **Media / uploads** (not in the current scope; e.g. photos of an issue): a private S3 bucket via `django-storages`,
  with uploads and downloads through **pre-signed URLs**, so files never pass through or stay on a container.

## 5. Celery worker deployment

- Runs as its own **ECS service** from the same image, so web and worker always run the same code version.
- **Broker:** ElastiCache Redis. Settings already in the code: `acks_late=True` (a message is redelivered if a
  task dies mid-way), `prefetch_multiplier=1`, retries with exponential backoff (2, 4, 8, 16 s), then `FAILED`.
- **Idempotency:** each notification is an outbox row with a unique key; the task locks it and skips rows already
  `SENT`, so redelivery or duplicate publishing never sends twice.
- **Graceful shutdown:** ECS sends SIGTERM during deploys; Celery's warm shutdown finishes the running task, and
  `stopTimeout` is set above the longest task time. Unfinished messages return to the queue (acks_late).
- **Scheduled recovery:** `manage.py resend_pending_notifications` runs every few minutes as an **EventBridge
  Scheduler → ECS task** (or Celery beat in a single-replica service) to re-queue rows left `PENDING` if Redis was
  unreachable when the user acted.

## 6. Scaling

| Component | How it scales |
|---|---|
| web | ECS Service Auto Scaling on CPU and ALB requests per target; minimum 2 tasks across 2 AZs |
| worker | Scales on **queue depth** (a custom CloudWatch metric from Redis queue length) |
| PostgreSQL | Vertical scaling of the RDS instance; **read replica** for dashboard and reporting queries if needed; connections kept low with gunicorn worker counts (or RDS Proxy) |
| Redis | Larger node type; cluster mode is unnecessary at this volume |
| Frontend | CloudFront edge caching, effectively unlimited |

The API is stateless (token auth, no local files), so any web task can serve any request.

## 7. CI/CD

The existing GitHub Actions pipeline changes only its last stage:

1. **Test:** backend tests on PostgreSQL and Redis, missing-migration check, frontend tests and build (already in place).
2. **Build:** backend image pushed to **ECR** (GitHub OIDC role, no long-lived AWS keys); React build uploaded to S3.
3. **Migrate:** a one-off ECS task runs `python manage.py migrate` before the new version starts (migrations
   written to be backward compatible, so old and new tasks can run side by side).
4. **Deploy:** rolling update of `web` and `worker` with the **ECS deployment circuit breaker** (automatic rollback
   if new tasks fail health checks); CloudFront invalidation of `index.html`.
5. Production deploys require approval through a GitHub **environment**.

## 8. Monitoring and alerting

- **Logs:** CloudWatch Logs for every container. The app already logs key actions and notification attempts with
  IDs only (no personal data).
- **Errors:** Sentry for exceptions in Django, Celery and React.
- **Alarms (SNS → email/Slack):** ALB 5xx rate and p95 latency, unhealthy targets, RDS CPU / free storage /
  connections, Redis memory, Celery queue depth, and the count of notifications in `FAILED`.
- **Health:** the ALB and ECS use `/health/`; a Route 53 health check or uptime monitor watches the public URL.

## 9. Failure recovery

| Failure | Recovery |
|---|---|
| A web or worker task crashes | ECS replaces it automatically; the ALB stops sending traffic to unhealthy tasks |
| Bad release | Deployment circuit breaker rolls back; or redeploy the previous image tag (every image is tagged by commit) |
| An Availability Zone goes down | Tasks run in 2 AZs; RDS and ElastiCache fail over to their standby replicas |
| Database corruption or a bad data change | RDS point-in-time restore to a new instance, then switch the app over |
| Redis unavailable | User actions still succeed (the notification is saved as `PENDING`); the scheduled resend job delivers it once Redis is back |
| Notification provider down | Retries with backoff, then `FAILED` with `last_error`; resend after the provider recovers |
| Region-level disaster (if required) | Cross-region RDS snapshot copies and infrastructure as code (Terraform / CDK) to rebuild in a second region |

## 10. Rough cost (small production)

Two small Fargate web tasks and one worker, `db.t4g.small` Multi-AZ RDS, `cache.t4g.micro` ElastiCache, ALB,
CloudFront and S3: roughly **USD 120–180 per month**, most of it RDS Multi-AZ and the ALB. A staging environment
can run single-AZ at about a third of that.
