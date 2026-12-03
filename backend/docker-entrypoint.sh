#!/bin/sh
# Waits for PostgreSQL, then (optionally) applies migrations and seeds demo data.
set -e

python - <<'PY'
import os, sys, time
import psycopg

dsn = dict(
    dbname=os.environ.get("POSTGRES_DB", "urbanvault"),
    user=os.environ.get("POSTGRES_USER", "urbanvault"),
    password=os.environ.get("POSTGRES_PASSWORD", ""),
    host=os.environ.get("POSTGRES_HOST", "db"),
    port=os.environ.get("POSTGRES_PORT", "5432"),
)
for attempt in range(30):
    try:
        psycopg.connect(**dsn, connect_timeout=2).close()
        break
    except psycopg.OperationalError:
        print(f"waiting for postgres ({attempt + 1}/30)...", flush=True)
        time.sleep(2)
else:
    sys.exit("postgres is not reachable")
PY

if [ "${RUN_MIGRATIONS:-0}" = "1" ]; then
  python manage.py migrate --noinput
  python manage.py seed_demo   # no-op if data already exists
fi

exec "$@"
