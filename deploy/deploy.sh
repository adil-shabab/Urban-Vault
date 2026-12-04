#!/bin/sh
# Runs ON THE SERVER, called by the GitHub Actions deploy job. Pulls the new images, restarts,
# and fails unless the app answers /health/, so a broken release shows up as a red pipeline.
set -eu
cd "$(dirname "$0")"
: "${BACKEND_IMAGE:?}" "${FRONTEND_IMAGE:?}"
export BACKEND_IMAGE FRONTEND_IMAGE
COMPOSE="docker compose -f docker-compose.prod.yml"

if [ ! -f .env ]; then
  echo "Missing $(pwd)/.env - create it from env.production.example first."; exit 1
fi

$COMPOSE pull
$COMPOSE up -d --remove-orphans
docker image prune -f >/dev/null

echo "waiting for /health/ ..."
for i in $(seq 1 40); do
  if $COMPOSE exec -T backend \
       python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health/')" 2>/dev/null; then
    echo "healthy: $BACKEND_IMAGE"
    exit 0
  fi
  sleep 3
done
echo "health check failed"; $COMPOSE logs --tail 80 backend; exit 1
