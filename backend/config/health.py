"""Health check for the load balancer / container orchestrator.

Returns 200 only if the database answers and the cache/broker Redis answers; otherwise 503 with
which dependency failed, so a broken task is taken out of rotation instead of serving errors.
"""

import logging

from django.core.cache import cache
from django.db import connection
from django.http import JsonResponse

logger = logging.getLogger("config.health")


def _database():
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1")


def _redis():
    cache.set("health", "ok", 5)
    if cache.get("health") != "ok":
        raise RuntimeError("cache round trip failed")


def health(request):
    checks = {}
    for name, probe in (("database", _database), ("redis", _redis)):
        try:
            probe()
            checks[name] = "ok"
        except Exception as exc:  # any failure means "not ready"; log the type, not connection strings
            logger.warning("health_check_failed dependency=%s error=%s", name, type(exc).__name__)
            checks[name] = "error"
    healthy = all(v == "ok" for v in checks.values())
    return JsonResponse({"status": "ok" if healthy else "error", "checks": checks}, status=200 if healthy else 503)
