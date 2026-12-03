#!/usr/bin/env bash
# Launch Clinic on one machine, from nothing: databases, migrations, every
# service and the demo data.
#
#   ./dev.sh              start (or restart) everything, then seed the demo data
#   ./dev.sh stop         stop the services; PostgreSQL, Redis and the gateway mock keep running
#   ./dev.sh down         stop the services and the containers; the data is kept
#   ./dev.sh reset        stop everything and delete the local databases
#   ./dev.sh status       what is running, and where
#   ./dev.sh seed         run the demo seed again (it never duplicates)
#   ./dev.sh demo-reset   put the demo back to its clean state, as the nightly reset does when deployed
#   ./dev.sh sweep        do what the platform's schedule does: queue due reminders
#   ./dev.sh sandbox-sweep  end the demo sandboxes whose time is up and delete them everywhere
#   ./dev.sh logs <name>  follow one service's log
#   ./dev.sh env          only write the settings files (.env, .env.demo, each service's .env.local)
#
# Options for start:  --watch (restart a service when its source changes)
#                     --no-build, --no-seed, --no-cac (leave the coding service out)
#
# Settings live in two git-ignored files this script creates on first run:
#   .env        shared development settings (ports, secrets generated here)
#   .env.demo   the demo sign-ins
# PostgreSQL is published on POSTGRES_PORT (.env, default 5432). If 5432 is
# taken on your machine, set another port there, or run once with
# POSTGRES_PORT=55432 ./dev.sh.
#
# Needs: Docker, Node 22+, pnpm, and the Rust toolchain (cargo) for pricing.
# Works with the bash 3.2 that ships with macOS.

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
MODULES="$ROOT/src/modules"
STATE="$ROOT/.dev"
LOGS="$STATE/logs"
PIDS="$STATE/pids"
ENV_FILE="$ROOT/.env"
DEMO_FILE="$ROOT/.env.demo"

# name:port of every process this script runs on the host, in start order.
SERVICES="iam:8000 pricing:8004 cac:8002 visits:8003 visits-worker:0 reminders:8005 reminders-worker:0 assistant:8006 ecommerce:8001 ecommerce-worker:0"
GATEWAY_PORT=18088

say() { printf '\033[1m==> %s\033[0m\n' "$*"; }
note() { printf '    %s\n' "$*"; }
fail() { printf '\033[31merror:\033[0m %s\n' "$*" >&2; exit 1; }

# ---- env files ---------------------------------------------------------------

# Reads KEY from a KEY=value file; prints nothing when it is absent.
env_get() { # file key
  [ -f "$1" ] || return 0
  awk -v key="$2" 'index($0, key "=") == 1 { value = substr($0, length(key) + 2) } END { print value }' "$1" |
    sed -e 's/^"\(.*\)"$/\1/'
}

# Sets KEY=value in a file, replacing the line if there is one. Other lines stay.
env_set() { # file key value
  local file="$1" key="$2" value="$3" tmp
  mkdir -p "$(dirname "$file")"
  touch "$file"
  tmp="$(mktemp)"
  awk -v key="$key" 'index($0, key "=") != 1' "$file" >"$tmp"
  # Generated env files can end without a newline; never glue two lines together.
  if [ -s "$tmp" ] && [ -n "$(tail -c 1 "$tmp")" ]; then printf '\n' >>"$tmp"; fi
  printf '%s=%s\n' "$key" "$value" >>"$tmp"
  mv "$tmp" "$file"
}

# Sets KEY only when the file does not have a value for it yet.
env_default() { # file key value
  [ -n "$(env_get "$1" "$2")" ] || env_set "$1" "$2" "$3"
}

random_secret() { openssl rand -base64 36 | tr -d '\n/+=' | cut -c1-40; }
random_password() { printf '%s-%s' "$(openssl rand -hex 6)" "$(openssl rand -hex 6)"; }
random_uuid() { uuidgen | tr '[:upper:]' '[:lower:]'; }

# Shared development settings. Every value already in .env is kept; a value
# given in the environment for this run (POSTGRES_PORT=55432 ./dev.sh) is saved.
prepare_env() {
  if [ ! -f "$ENV_FILE" ]; then
    printf '# Local development settings for Launch Clinic. Git-ignored; never used for deployments.\n' >"$ENV_FILE"
  fi
  local key
  for key in POSTGRES_PORT CORS_ORIGINS AGENT_MODEL DEMO_LOCKED DEMO_SANDBOXES; do
    if [ -n "${!key:-}" ]; then env_set "$ENV_FILE" "$key" "${!key}"; fi
  done
  env_default "$ENV_FILE" POSTGRES_PORT 5432
  # Browser origins allowed to call the services: the web app in apps/web.
  env_default "$ENV_FILE" CORS_ORIGINS http://localhost:5199
  # One issuer and audience for every session token: IAM signs with them, the
  # other services check them.
  env_default "$ENV_FILE" JWT_ISSUER launch-clinic-iam
  env_default "$ENV_FILE" JWT_AUDIENCE launch-clinic-api
  # One service-to-service key shared by every service.
  env_default "$ENV_FILE" HMAC_SECRET_KEY "$(random_secret)"
  env_default "$ENV_FILE" BETTER_AUTH_SECRET "$(random_secret)"
  env_default "$ENV_FILE" FORKLAUNCH_SCHEDULE_SECRET "$(random_secret)"
  # Signs the demo seed and reset when a person starts them (scripts/demo-seed.mjs).
  env_default "$ENV_FILE" DEMO_SEED_SECRET "$(random_secret)"
  # true closes sign-up and clinic creation, as on the public demo. Open locally.
  env_default "$ENV_FILE" DEMO_LOCKED false
  # true lets anyone start a private demo sandbox with one press ("Try the demo").
  env_default "$ENV_FILE" DEMO_SANDBOXES true
  env_default "$ENV_FILE" AGENT_MODEL luna
  # Pricing (Rust). TENANT_ID is the tenant of this deployment: the fee
  # schedule is loaded for it once and every clinic is priced from it.
  env_default "$ENV_FILE" ENCRYPTION_KEY_HEX "$(openssl rand -hex 32)"
  env_default "$ENV_FILE" PRICING_TENANT_ID "$(random_uuid)"
  env_default "$ENV_FILE" PRICING_STORAGE_ENCRYPTION_NAMESPACE pricing-records
  env_default "$ENV_FILE" PRICING_DATABASE_URL postgresql://pricing_app@postgresql:5432/launch_clinic_pricing
  env_default "$ENV_FILE" PRICING_MIGRATION_DATABASE_URL postgresql://pricing_owner@postgresql:5432/launch_clinic_pricing
  env_default "$ENV_FILE" DATABASE_ALLOW_PLAINTEXT_DEVELOPMENT true
  # Containers reach pricing by name over plain http (docker compose only).
  env_default "$ENV_FILE" PRICING_ALLOW_PLAINTEXT_DEVELOPMENT true

  POSTGRES_PORT="$(env_get "$ENV_FILE" POSTGRES_PORT)"
  CORS_ORIGINS="$(env_get "$ENV_FILE" CORS_ORIGINS)"
  JWT_ISSUER="$(env_get "$ENV_FILE" JWT_ISSUER)"
  JWT_AUDIENCE="$(env_get "$ENV_FILE" JWT_AUDIENCE)"
  HMAC_SECRET_KEY="$(env_get "$ENV_FILE" HMAC_SECRET_KEY)"
  BETTER_AUTH_SECRET="$(env_get "$ENV_FILE" BETTER_AUTH_SECRET)"
  FORKLAUNCH_SCHEDULE_SECRET="$(env_get "$ENV_FILE" FORKLAUNCH_SCHEDULE_SECRET)"
  DEMO_SEED_SECRET="$(env_get "$ENV_FILE" DEMO_SEED_SECRET)"
  DEMO_LOCKED="$(env_get "$ENV_FILE" DEMO_LOCKED)"
  DEMO_SANDBOXES="$(env_get "$ENV_FILE" DEMO_SANDBOXES)"
  AGENT_MODEL="$(env_get "$ENV_FILE" AGENT_MODEL)"
  ENCRYPTION_KEY_HEX="$(env_get "$ENV_FILE" ENCRYPTION_KEY_HEX)"
  PRICING_TENANT_ID="$(env_get "$ENV_FILE" PRICING_TENANT_ID)"
  PRICING_STORAGE_ENCRYPTION_NAMESPACE="$(env_get "$ENV_FILE" PRICING_STORAGE_ENCRYPTION_NAMESPACE)"
  # The TypeScript services' field-encryption key: the development key the
  # scaffold wrote into docker-compose.yaml, so both ways of running the app
  # read the same local data. Override it in .env to use another.
  ENCRYPTION_KEY="$(env_get "$ENV_FILE" ENCRYPTION_KEY)"
  if [ -z "$ENCRYPTION_KEY" ]; then
    ENCRYPTION_KEY="$(awk '$1 == "ENCRYPTION_KEY:" { print $2; exit }' "$ROOT/docker-compose.yaml")"
  fi
  [ -n "$ENCRYPTION_KEY" ] || fail "No ENCRYPTION_KEY in .env or docker-compose.yaml"
  export POSTGRES_PORT CORS_ORIGINS JWT_ISSUER JWT_AUDIENCE HMAC_SECRET_KEY BETTER_AUTH_SECRET
  export FORKLAUNCH_SCHEDULE_SECRET AGENT_MODEL DEMO_SEED_SECRET DEMO_LOCKED
}

# The demo sign-ins. Passwords are generated on this machine, never committed.
prepare_demo_env() {
  if [ ! -f "$DEMO_FILE" ]; then
    printf '# Demo sign-ins for Launch Clinic (fake people, local only). Git-ignored.\n' >"$DEMO_FILE"
    chmod 600 "$DEMO_FILE"
  fi
  env_default "$DEMO_FILE" DEMO_MAPLE_EMAIL maple.frontdesk@example.com
  env_default "$DEMO_FILE" DEMO_MAPLE_PASSWORD "$(random_password)"
  env_default "$DEMO_FILE" DEMO_HARBOR_EMAIL harbor.frontdesk@example.com
  env_default "$DEMO_FILE" DEMO_HARBOR_PASSWORD "$(random_password)"
  env_default "$DEMO_FILE" DEMO_BOTH_EMAIL floating.nurse@example.com
  env_default "$DEMO_FILE" DEMO_BOTH_PASSWORD "$(random_password)"
}

# Each service reads `.env.local` in its own folder. These are git-ignored, so
# they are written here from the shared settings. Only the keys below are
# touched; anything else in a file (a Stripe test key, say) is left alone.
write_typescript_env() { # module port database db-user redis-db
  local file="$MODULES/$1/.env.local"
  env_set "$file" NODE_ENV development
  # 0.0.0.0 so the gateway mock (a container) can deliver events to the host.
  env_set "$file" HOST 0.0.0.0
  env_set "$file" PROTOCOL http
  env_set "$file" PORT "$2"
  env_set "$file" VERSION v1
  env_set "$file" DOCS_PATH /docs
  env_set "$file" DB_NAME "$3"
  env_set "$file" DB_HOST localhost
  env_set "$file" DB_PORT "$POSTGRES_PORT"
  env_set "$file" DB_USER "$4"
  env_set "$file" DB_PASSWORD postgresql
  env_set "$file" REDIS_URL "redis://localhost:6379/$5"
  env_set "$file" OTEL_SERVICE_NAME "launch-clinic-$1-dev"
  env_set "$file" OTEL_EXPORTER_OTLP_ENDPOINT http://localhost:4318
  env_set "$file" ENCRYPTION_KEY "$ENCRYPTION_KEY"
  env_set "$file" HMAC_SECRET_KEY "$HMAC_SECRET_KEY"
  env_set "$file" JWKS_PUBLIC_KEY_URL http://localhost:8000/api/auth/jwks
  env_set "$file" IAM_URL http://localhost:8000
  env_set "$file" CORS_ORIGINS "$CORS_ORIGINS"
  env_set "$file" JWT_ISSUER "$JWT_ISSUER"
  env_set "$file" JWT_AUDIENCE "$JWT_AUDIENCE"
  env_set "$file" PLATFORM_GATEWAY_URL "http://localhost:$GATEWAY_PORT"
  env_set "$file" INSTANCE_ID local-instance
  env_set "$file" INSTANCE_HMAC_KEY local-dev-instance-key
}

write_service_env() {
  local file

  write_typescript_env iam 8000 launch-clinic-iam-dev iam_owner 0
  file="$MODULES/iam/.env.local"
  env_set "$file" BETTER_AUTH_SECRET "$BETTER_AUTH_SECRET"
  env_set "$file" BETTER_AUTH_BASE_PATH /api/auth
  env_set "$file" BETTER_AUTH_URL http://localhost:8000
  env_set "$file" DEMO_LOCKED "$DEMO_LOCKED"
  # Demo sandboxes: IAM makes the sign-ins and clinics, visits the sample data.
  env_set "$file" DEMO_SANDBOXES "$DEMO_SANDBOXES"
  env_set "$file" VISITS_URL http://localhost:8003
  # The passwords of the demo sign-ins the seed creates. IAM is the only
  # service that reads them. (The addresses are fixed in IAM's demo seed.)
  local demo_key
  for demo_key in DEMO_MAPLE_PASSWORD DEMO_HARBOR_PASSWORD DEMO_BOTH_PASSWORD; do
    env_set "$file" "$demo_key" "$(env_get "$DEMO_FILE" "$demo_key")"
  done

  write_typescript_env ecommerce 8001 launch-clinic-ecommerce-dev ecommerce_owner 1
  file="$MODULES/ecommerce/.env.local"
  env_default "$file" ORDER_EVENT_QUEUE order-events
  # Placeholders: card and PayPal payments stay off until real test keys are put here.
  # No Stripe key: payments go through the gateway mock. A key here, even a
  # placeholder, would win over the gateway and send every call to Stripe.
  env_set "$file" STRIPE_API_KEY ""
  env_set "$file" STRIPE_WEBHOOK_SECRET ""
  env_default "$file" PAYPAL_CLIENT_ID replace-with-paypal-client-id
  env_default "$file" PAYPAL_CLIENT_SECRET replace-with-paypal-client-secret
  env_default "$file" PAYPAL_BASE_URL https://api-m.sandbox.paypal.com
  env_default "$file" PAYPAL_WEBHOOK_ID replace-with-paypal-webhook-id

  write_typescript_env visits 8003 launch-clinic-visits-dev visits_owner 3
  file="$MODULES/visits/.env.local"
  env_set "$file" CAC_URL http://localhost:8002
  env_set "$file" PRICING_URL http://localhost:8004
  env_set "$file" REMINDERS_URL http://localhost:8005
  env_set "$file" FORKLAUNCH_SCHEDULE_SECRET "$FORKLAUNCH_SCHEDULE_SECRET"
  env_set "$file" ECOMMERCE_URL http://localhost:8001
  env_set "$file" DEMO_SEED_SECRET "$DEMO_SEED_SECRET"
  env_set "$file" DEMO_LOCKED "$DEMO_LOCKED"
  # The demo sandbox sweep deletes a sandbox's rows in every service.
  env_set "$file" ASSISTANT_URL http://localhost:8006
  # Visit summaries are written by visits-worker (worker.ts), not the server.
  env_set "$file" SUMMARY_WORKER separate

  write_typescript_env reminders 8005 launch-clinic-reminders-dev reminders_server_owner 5
  file="$MODULES/reminders/.env.local"
  env_set "$file" QUEUE_NAME launch-clinic-reminders-dev
  env_set "$file" VISITS_URL http://localhost:8003
  # A locked demo keeps every reminder in the demo sink.
  env_set "$file" DEMO_LOCKED "$DEMO_LOCKED"

  write_typescript_env assistant 8006 launch-clinic-assistant-dev assistant_owner 4
  file="$MODULES/assistant/.env.local"
  env_set "$file" VISITS_URL http://localhost:8003
  env_set "$file" AGENT_MODEL "$AGENT_MODEL"

  write_typescript_env cac 8002 launch-clinic-cac-dev cac_owner 2

  # Pricing is a Rust service: it reads its settings from the environment
  # (see pricing_env below). This file is the same settings, for `cargo run`.
  file="$MODULES/pricing/.env.local"
  pricing_env | while IFS='=' read -r key value; do env_set "$file" "$key" "$value"; done
}

pricing_env() {
  cat <<EOF
HOST=127.0.0.1
PORT=8004
PROTOCOL=http
VERSION=v1
DOCS_PATH=/docs
RUST_LOG=info
MCP_ENABLED=true
PUBLIC_ORIGIN=http://localhost:8004
MCP_ALLOWED_HOSTS=localhost
DATABASE_URL=postgresql://pricing_app@127.0.0.1:$POSTGRES_PORT/launch_clinic_pricing
MIGRATION_DATABASE_URL=postgresql://pricing_owner@127.0.0.1:$POSTGRES_PORT/launch_clinic_pricing
TENANT_ID=$PRICING_TENANT_ID
STORAGE_ENCRYPTION_NAMESPACE=$PRICING_STORAGE_ENCRYPTION_NAMESPACE
ENCRYPTION_KEY_HEX=$ENCRYPTION_KEY_HEX
ENCRYPTION_KEY_ID=primary
ENCRYPTION_LEGACY_KEY_HEX=disabled
DATABASE_ALLOW_PLAINTEXT_DEVELOPMENT=true
CORS_ORIGINS=$CORS_ORIGINS
JWKS_PUBLIC_KEY_URL=http://localhost:8000/api/auth/jwks
JWT_ISSUER=$JWT_ISSUER
JWT_AUDIENCE=$JWT_AUDIENCE
SQLX_OFFLINE=true
EOF
}

# ---- processes ---------------------------------------------------------------

port_of() { # name
  local entry
  for entry in $SERVICES; do
    if [ "${entry%%:*}" = "$1" ]; then printf '%s' "${entry##*:}"; return; fi
  done
}

# Stops a process and everything it started.
kill_tree() { # pid
  local child
  for child in $(pgrep -P "$1" 2>/dev/null || true); do kill_tree "$child"; done
  kill "$1" 2>/dev/null || true
}

stop_service() { # name
  local name="$1" pid port
  if [ -f "$PIDS/$name.pid" ]; then
    pid="$(cat "$PIDS/$name.pid")"
    kill_tree "$pid"
    rm -f "$PIDS/$name.pid"
  fi
  port="$(port_of "$name")"
  if [ -n "$port" ] && [ "$port" != 0 ]; then
    # Whatever of ours is still listening (a service left over from another run).
    for pid in $(lsof -nP -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null || true); do
      case "$(ps -o command= -p "$pid" 2>/dev/null || true)" in
        *"$ROOT"*|*tsx*|*target/debug/pricing*) kill "$pid" 2>/dev/null || true ;;
      esac
    done
  fi
}

stop_services() {
  local entry
  for entry in $SERVICES; do stop_service "${entry%%:*}"; done
}

wait_for_port_free() { # port
  local tries=0
  while lsof -nP -tiTCP:"$1" -sTCP:LISTEN >/dev/null 2>&1; do
    tries=$((tries + 1))
    [ "$tries" -lt 40 ] || fail "Port $1 is in use by another program: $(lsof -nP -iTCP:"$1" -sTCP:LISTEN | tail -1)"
    sleep 0.25
  done
}

wait_for_health() { # name port
  local tries=0
  until curl -fsS -o /dev/null "http://localhost:$2/health" 2>/dev/null; do
    tries=$((tries + 1))
    if ! kill -0 "$(cat "$PIDS/$1.pid" 2>/dev/null || echo 0)" 2>/dev/null; then
      tail -n 30 "$LOGS/$1.log" >&2 || true
      fail "$1 stopped while starting. Full log: $LOGS/$1.log"
    fi
    if [ "$tries" -ge 240 ]; then
      tail -n 30 "$LOGS/$1.log" >&2 || true
      fail "$1 did not answer on port $2 within 2 minutes. Full log: $LOGS/$1.log"
    fi
    sleep 0.5
  done
  note "$1 is up on http://localhost:$2"
}

start_typescript() { # name module entry port
  local name="$1" module="$2" entry="$3" port="$4" runner="tsx"
  [ "$WATCH" = 1 ] && runner="tsx watch"
  if [ "$port" != 0 ]; then wait_for_port_free "$port"; fi
  (
    cd "$MODULES/$module"
    # shellcheck disable=SC2086
    DOTENV_FILE_PATH=.env.local nohup ./node_modules/.bin/$runner "$entry" >"$LOGS/$name.log" 2>&1 &
    echo $! >"$PIDS/$name.pid"
  )
  if [ "$port" != 0 ]; then wait_for_health "$name" "$port"; else note "$name started"; fi
}

start_pricing() {
  wait_for_port_free 8004
  (
    cd "$ROOT"
    # shellcheck disable=SC2046
    env $(pricing_env | grep -v '^MIGRATION_DATABASE_URL=') nohup "$ROOT/target/debug/pricing" >"$LOGS/pricing.log" 2>&1 &
    echo $! >"$PIDS/pricing.pid"
  )
  wait_for_health pricing 8004
}

# ---- steps -------------------------------------------------------------------

compose() { (cd "$ROOT" && docker compose "$@"); }

check_tools() {
  local tool
  for tool in docker node pnpm cargo curl openssl lsof; do
    command -v "$tool" >/dev/null 2>&1 || fail "$tool is not installed"
  done
  docker info >/dev/null 2>&1 || fail "Docker is not running"
}

start_infrastructure() {
  say "PostgreSQL (port $POSTGRES_PORT), Redis and the gateway mock"
  # In this mode the services run on the host, so the gateway mock (a
  # container) delivers its email, text and payment events to the host.
  export MOCK_EVENTS_URL_EMAIL="http://host.docker.internal:8003,http://host.docker.internal:8005"
  export MOCK_EVENTS_URL_SMS="http://host.docker.internal:8003,http://host.docker.internal:8005"
  export MOCK_EVENTS_URL_PAYMENTS="http://host.docker.internal:8001"
  # The same services may be running as containers (docker compose up or
  # forklaunch dev); both ways use ports 8000 to 8006, so stop those first.
  compose stop iam ecommerce ecommerce-worker cac visits pricing reminders-server \
    reminders-worker assistant >/dev/null 2>&1 || true
  compose up -d --wait postgresql redis
  compose up -d gateway-mock
  # Creates each service's database and its two roles; changes nothing on a second run.
  compose run --rm postgresql-provision >"$LOGS/postgresql-provision.log" 2>&1 ||
    { tail -n 20 "$LOGS/postgresql-provision.log" >&2; fail "Could not create the service databases"; }
  local tries=0
  until curl -fsS -o /dev/null "http://localhost:$GATEWAY_PORT/health" 2>/dev/null; do
    tries=$((tries + 1))
    [ "$tries" -lt 120 ] || fail "The gateway mock did not start: docker compose logs gateway-mock"
    sleep 1
  done
}

build_everything() {
  if [ ! -d "$MODULES/node_modules" ]; then
    say "Installing packages"
    (cd "$MODULES" && pnpm install)
  fi
  [ "$BUILD" = 1 ] || return 0
  say "Building pricing (Rust)"
  (cd "$ROOT" && cargo build -p pricing)
  say "Building the TypeScript services"
  if ! (cd "$MODULES" && pnpm build >"$LOGS/build.log" 2>&1); then
    tail -n 40 "$LOGS/build.log" >&2
    fail "The TypeScript build failed. Full log: $LOGS/build.log"
  fi
}

migrate_everything() {
  say "Migrations"
  local module modules="iam ecommerce visits reminders assistant"
  [ "$WITH_CAC" = 1 ] && modules="$modules cac"
  for module in $modules; do
    (cd "$MODULES/$module" && pnpm migrate:up >"$LOGS/migrate-$module.log" 2>&1) ||
      { tail -n 30 "$LOGS/migrate-$module.log" >&2; fail "Migrations failed for $module"; }
    note "$module"
  done
  # Applies pricing's migrations and loads the fee schedule for TENANT_ID.
  (
    cd "$ROOT"
    # shellcheck disable=SC2046
    env $(pricing_env) "$ROOT/target/debug/pricing" --migrate >"$LOGS/migrate-pricing.log" 2>&1
  ) || { tail -n 30 "$LOGS/migrate-pricing.log" >&2; fail "Migrations failed for pricing"; }
  note "pricing (fee schedule loaded)"
}

start_services() {
  say "Services"
  stop_services
  start_typescript iam iam server.ts 8000
  start_pricing
  if [ "$WITH_CAC" = 1 ]; then start_typescript cac cac server.ts 8002; fi
  start_typescript visits visits server.ts 8003
  start_typescript visits-worker visits worker.ts 0
  start_typescript reminders reminders server.ts 8005
  start_typescript reminders-worker reminders worker.ts 0
  start_typescript assistant assistant server.ts 8006
  start_typescript ecommerce ecommerce server.ts 8001
  start_typescript ecommerce-worker ecommerce worker.ts 0
}

# The demo data is loaded by the services themselves: one signed call to the
# visits service, exactly as a deployed copy is seeded. See scripts/demo-seed.mjs.
seed() {
  say "Demo data"
  (cd "$ROOT" && node scripts/demo-seed.mjs "$@")
  cat <<EOF

    Sign in as (passwords are in .env.demo):
      $(env_get "$DEMO_FILE" DEMO_MAPLE_EMAIL)   Maple Street Clinic
      $(env_get "$DEMO_FILE" DEMO_HARBOR_EMAIL)  Harbor Family Practice
      $(env_get "$DEMO_FILE" DEMO_BOTH_EMAIL)    both clinics
EOF
}

summary() {
  cat <<EOF

Launch Clinic is running.

  IAM (sign-in)   http://localhost:8000      Assistant   http://localhost:8006
  Shop (+ worker) http://localhost:8001      Reminders   http://localhost:8005 (+ worker)
  Visits          http://localhost:8003      Pricing     http://localhost:8004 (Rust)
  Coding (cac)    http://localhost:8002
  Gateway mock    http://localhost:$GATEWAY_PORT     PostgreSQL  localhost:$POSTGRES_PORT

  API reference of a service: http://localhost:<port>/api/v1/docs
  Email and texts "sent" locally: http://localhost:$GATEWAY_PORT/__mock/requests
  Web app (apps/web): cd apps/web && pnpm install && pnpm dev   ->  ${CORS_ORIGINS%%,*}

  Demo sign-ins are in .env.demo (git-ignored).
  Logs: .dev/logs/<service>.log        Stop: ./dev.sh stop
EOF
}

status() {
  local entry name port state
  for entry in $SERVICES; do
    name="${entry%%:*}"
    port="${entry##*:}"
    state="stopped"
    if [ -f "$PIDS/$name.pid" ] && kill -0 "$(cat "$PIDS/$name.pid")" 2>/dev/null; then
      state="running"
      if [ "$port" != 0 ] && ! curl -fsS -o /dev/null "http://localhost:$port/health" 2>/dev/null; then
        state="running, not answering yet"
      fi
    fi
    if [ "$port" = 0 ]; then printf '  %-18s %s\n' "$name" "$state"; else printf '  %-18s %-28s http://localhost:%s\n' "$name" "$state" "$port"; fi
  done
  compose ps --format '  {{.Service}}  {{.Status}}' 2>/dev/null || true
}

# ---- commands ----------------------------------------------------------------

COMMAND="start"
WATCH=0
BUILD=1
SEED=1
WITH_CAC=1
LOG_NAME=""
for argument in "$@"; do
  case "$argument" in
    start|up|stop|down|reset|status|seed|demo-reset|sweep|sandbox-sweep|logs|env) COMMAND="$argument" ;;
    --watch) WATCH=1 ;;
    --no-build) BUILD=0 ;;
    --no-seed) SEED=0 ;;
    --with-cac) WITH_CAC=1 ;;
    --no-cac) WITH_CAC=0 ;;
    -h|--help) sed -n '2,27p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    -*) fail "Unknown option $argument (see ./dev.sh --help)" ;;
    *) if [ "$COMMAND" = logs ]; then LOG_NAME="$argument"; else fail "Unknown command $argument (see ./dev.sh --help)"; fi ;;
  esac
done
mkdir -p "$LOGS" "$PIDS"

case "$COMMAND" in
  start|up)
    check_tools
    prepare_env
    prepare_demo_env
    start_infrastructure
    build_everything
    write_service_env
    migrate_everything
    start_services
    if [ "$SEED" = 1 ]; then seed; fi
    summary
    ;;
  stop)
    stop_services
    say "Services stopped. PostgreSQL, Redis and the gateway mock are still running (./dev.sh down stops them)."
    ;;
  down)
    stop_services
    prepare_env
    compose down
    say "Everything is stopped. The data is kept (./dev.sh reset deletes it)."
    ;;
  reset)
    stop_services
    prepare_env
    compose down --volumes
    say "Everything is stopped and the local databases are deleted. ./dev.sh starts again from nothing."
    ;;
  status) status ;;
  env) prepare_env; prepare_demo_env; write_service_env; say "Wrote .env, .env.demo and each service's .env.local" ;;
  seed) check_tools; prepare_env; prepare_demo_env; seed ;;
  demo-reset) check_tools; prepare_env; prepare_demo_env; seed --reset ;;
  sweep) prepare_env; (cd "$ROOT" && node scripts/scheduled-sweep.mjs) ;;
  sandbox-sweep) prepare_env; (cd "$ROOT" && node scripts/demo-sandbox-sweep.mjs) ;;
  logs)
    [ -n "$LOG_NAME" ] || fail "Which one? ./dev.sh logs <$(ls "$LOGS" | sed 's/\.log$//' | tr '\n' '|' | sed 's/|$//')>"
    tail -n 100 -f "$LOGS/$LOG_NAME.log"
    ;;
esac
