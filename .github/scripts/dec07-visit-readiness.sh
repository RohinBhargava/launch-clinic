#!/usr/bin/env bash
set -euo pipefail

./dev.sh env
docker compose up --detach --wait --wait-timeout 150 postgresql redis
docker compose run --rm --no-deps postgresql-provision
docker compose run --rm --no-deps visits-migrate
docker compose up --detach --no-deps --no-build visits

id="$(docker compose ps --quiet visits)"
test -n "$id"
docker inspect --format 'Container process {{json .Config.Cmd}}, working directory {{.Config.WorkingDir}}, user {{.Config.User}}' "$id"
docker inspect --format '{{json .Config.Cmd}}' "$id" | jq -e 'index("/app/visits/production/server.mjs") != null' >/dev/null
test "$(docker inspect --format '{{.Config.User}}' "$id")" = "node"

for attempt in $(seq 1 90); do
  if response="$(curl --fail --silent --max-time 3 http://127.0.0.1:8003/health/ready)" &&
     jq -e '.service == "visits" and .status == "ready" and .checks.database == "ok" and .checks.cache == "ok"' <<< "$response" >/dev/null; then
    printf 'PASS Launch Clinic visits HTTP /health/ready: %s\n' "$response"
    exit 0
  fi
  sleep 2
done
docker compose logs --no-color --tail 70 visits
exit 1
