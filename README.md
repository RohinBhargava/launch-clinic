# Launch Clinic

A sample clinic app built with ForkLaunch. Two clinics share one deployment and
cannot see each other's patients. Everyone in it is invented: made-up names,
`example.com` addresses and 555-01xx phone numbers. It is not a real clinic and
nothing in it is medical advice.

| Service | What it does | Local address |
| --- | --- | --- |
| `iam` | Sign-in, clinics (organizations) and roles (Better Auth) | http://localhost:8000 |
| `ecommerce` | The clinic shop: catalog and carts | http://localhost:8001 |
| `cac` | Medical coding: checks the codes entered for a visit, and checks its claim | http://localhost:8002 |
| `visits` | Patients, visits, reminders, summaries | http://localhost:8003 |
| `pricing` | Visit price estimates, written in Rust | http://localhost:8004 |
| `reminders` | Queue and worker that send due reminders | http://localhost:8005 |
| `assistant` | Front-desk assistant that asks before it acts | http://localhost:8006 |
| `apps/web` | The website | http://localhost:5199 |

## Run it on your machine

You need Docker, Node 22 or newer, pnpm and the Rust toolchain.

```bash
./dev.sh
```

That one command starts PostgreSQL, Redis and a local stand-in for the
ForkLaunch gateway (email, texts and models, with no accounts or keys), creates
the databases, runs every migration, starts every service and asks the
services to load the demo data. Run it again whenever you like: it restarts the services and never
duplicates data. Then start the website:

```bash
cd apps/web && pnpm install && pnpm dev
```

The demo has two clinics, Maple Street Clinic and Harbor Family Practice, one
front-desk user for each and one user who belongs to both. Their sign-ins are
written to `.env.demo`, with passwords generated on your machine. That file and
`.env` (ports and development secrets) are git-ignored; `.env.example` lists
what is in them.

| Command | What it does |
| --- | --- |
| `./dev.sh` | Start or restart everything, then seed |
| `./dev.sh status` | What is running, and where |
| `./dev.sh logs visits` | Follow one service's log (`.dev/logs/`) |
| `./dev.sh sweep` | Queue due reminders, as the platform's schedule does when deployed |
| `./dev.sh seed` | Load the demo data again; scheduled sample visits move to today and tomorrow, and what you added stays |
| `./dev.sh demo-reset` | Put the demo back to its clean state: sample patients and visits restored, added ones deleted, carts emptied |
| `./dev.sh stop` | Stop the services, keep the databases running |
| `./dev.sh down` | Stop everything, keep the data |
| `./dev.sh reset` | Stop everything and delete the local databases |

Useful options: `--watch` restarts a service when its source changes,
`--no-build` skips the build, `--no-cac` leaves the coding service out.

If port 5432 is already in use, pick another port for PostgreSQL once and it is
remembered in `.env`:

```bash
POSTGRES_PORT=55432 ./dev.sh
```

Email and texts are not really sent. See what would have gone out at
http://localhost:18088/__mock/requests. Each service's API reference is at
`http://localhost:<port>/api/v1/docs`.

### What runs where

`./dev.sh` runs the services as ordinary processes on your machine and only
PostgreSQL, Redis and the gateway mock in Docker, which keeps a restart to a
few seconds. `docker-compose.yaml` runs the same services as containers from
the production images, with the same settings from `.env`:

```bash
./dev.sh env      # writes .env if it is not there yet
docker compose up -d iam visits reminders-server reminders-worker pricing assistant ecommerce ecommerce-worker
```

Use one way or the other: both use ports 8000 to 8006 (`./dev.sh` stops the
containers before it starts its own processes). The first image build takes a
few minutes.

Without the coding service (`cac`), completing a visit still works: the note is
saved and the visit keeps the codes it had. The claim check answers 502 until
the service is back.

### Medical coding

The `cac` service is ForkLaunch's coding module. It does two things for a
visit, and a person stays in charge of both:

- **It checks codes.** Whoever completes a visit enters its diagnosis codes
  (ICD-10-CM) and procedure codes, or writes them out in the note. The service
  says which are real codes and what they mean. It does not read the note and
  it does not suggest codes.
- **It checks the claim.** `POST /visits/:id/claim-check` runs the visit's
  codes through the module's claim check ("scrub"): two procedures that cannot
  be billed together, more units than allowed, a procedure no diagnosis
  supports, a code that does not exist. It returns the findings. Nothing is
  submitted to a payer.

The procedure codes are the module's own sample set (`PROC-001` to
`PROC-011`), and the rules it checks are sample rules written for those codes.
They are not CPT codes and not real payer rules: CPT is licensed by the
American Medical Association and this app holds none of it. Diagnosis codes
are checked against fourteen public ICD-10-CM codes that the demo seed loads
(the list in `src/modules/cac/persistence/sample-data`); that folder's README
says how to load the full CDC file.

The coding service receives codes, units, the visit date and the patient's id.
It never receives a name, a date of birth or the note.

### Settings that matter

| Setting (`.env`) | Meaning |
| --- | --- |
| `POSTGRES_PORT` | Port PostgreSQL is published on (default 5432) |
| `CORS_ORIGINS` | Websites allowed to call the services, comma-separated. Locally the website on `http://localhost:5199`; when deployed, the website's public address |
| `JWT_ISSUER`, `JWT_AUDIENCE` | The issuer and audience IAM writes into every session token, and that `pricing` checks |
| `HMAC_SECRET_KEY` | The one key services use to call each other |
| `DEMO_LOCKED` | `true` closes sign-up and clinic creation, as on the public demo (see below). `false` locally |
| `DEMO_SEED_SECRET` | Signs the demo seed and reset when a person starts them |
| `PRICING_TENANT_ID` | The tenant the fee schedule is loaded for. It is one schedule for the whole deployment, so every clinic is priced from it |

## The demo data, and the public demo

The demo data is loaded by the services themselves, the same way on your
machine and when deployed. One signed call to the visits service
(`POST /internal/demo/seed`, made by `scripts/demo-seed.mjs`) does it all from
inside the deployment: IAM creates the three demo sign-ins and the two
clinics, visits writes the sample patients and visits with dates worked out
from the moment it runs, the shop loads its catalog and the coding service
its sample diagnosis codes. Nobody needs database access, and no password is
sent anywhere: IAM reads the demo passwords from its own settings
(`DEMO_MAPLE_PASSWORD`, `DEMO_HARBOR_PASSWORD`, `DEMO_BOTH_PASSWORD`).

`POST /internal/demo/reset` is the same call with one difference: it puts
everything back. Patients and visits that are not part of the sample are
deleted, the sample ones get their original values again, clinic names and
time zones are restored and carts are emptied. A deployed demo runs it every
night as a scheduled call.

Both routes refuse any call that is not signed, either by the platform's
schedule or with `DEMO_SEED_SECRET`.

A public copy runs with `DEMO_LOCKED=true`. Then:

- Nobody can create an account or a clinic. The sign-in service answers 404
  for sign-up, clinic creation and every route that would change the shared
  demo accounts (password, email, members, invitations, other people's
  sessions). The website shows a "Demo sign-in" note instead of those forms.
- Someone signed in as a demo user can use the app as front-desk staff would:
  add patients and visits, complete and cancel visits, send reminders, check
  claims, change the clinic's name, fill a cart, talk to the assistant. All
  of it is undone by the nightly reset.
- A new patient must have an `@example.com` email and a 555-01xx phone
  number, so a reminder can never reach a real person.

Try it locally: `DEMO_LOCKED=true ./dev.sh` (the choice is remembered in
`.env`; `DEMO_LOCKED=false ./dev.sh` opens it again).

## Deploying the public demo

The steps for a first deploy to an environment called `demo` in `us-west-2`, on
the organization's own shared hosts, with no compliance framework declared.
Run them here, at the application root. Replace each `<...>`; the three demo
passwords and the seed secret are yours to choose (8 characters or more) and
are stored by the platform, never in this repository.

```bash
export FORKLAUNCH_ACCOUNT=<account>          # or pass --account <account> to every command

# 1. Register the application and the environment.
forklaunch app create --name "Launch Clinic" \
  --description "Sample clinic app with made-up patients" --cluster-type org-shared
forklaunch environment create -e demo --region us-west-2

# 2. Cut the release. It runs `pnpm build` here, which also rebuilds website/.
forklaunch release create --version 0.1.0 --local --yes

# 3. Settings. Application scope first, then one service each.
forklaunch config set DEMO_LOCKED=true                -e demo -r us-west-2
forklaunch config set JWT_ISSUER=launch-clinic-iam    -e demo -r us-west-2
forklaunch config set JWT_AUDIENCE=launch-clinic-api  -e demo -r us-west-2
forklaunch config set BETTER_AUTH_BASE_PATH=/api/auth -e demo -r us-west-2 -s iam
forklaunch config set DEMO_MAPLE_PASSWORD='<password>'  -e demo -r us-west-2 -s iam
forklaunch config set DEMO_HARBOR_PASSWORD='<password>' -e demo -r us-west-2 -s iam
forklaunch config set DEMO_BOTH_PASSWORD='<password>'   -e demo -r us-west-2 -s iam
forklaunch config set DEMO_SEED_SECRET='<seed secret>'  -e demo -r us-west-2 -s visits
forklaunch config set ORDER_EVENT_QUEUE=order-events    -e demo -r us-west-2 -s ecommerce
# Optional: the assistant's model, and cited sources for clinical questions.
forklaunch config set AGENT_MODEL=luna                  -e demo -r us-west-2 -s assistant
forklaunch config set EVIDENCE_MCP_URL='<https://.../mcp>' -e demo -r us-west-2 -s assistant
forklaunch config set EVIDENCE_MCP_TOKEN='<token>'         -e demo -r us-west-2 -s assistant

# 4. Host the website, check nothing is missing, preview, deploy.
forklaunch app website --environment demo --region us-west-2 --enable
forklaunch environment status -e demo -r us-west-2       # must list nothing that needs a value
forklaunch deploy create --release 0.1.0 --environment demo --region us-west-2 \
  --cluster-type org-shared --compute auto --node-env production --dry-run
forklaunch deploy create --release 0.1.0 --environment demo --region us-west-2 \
  --cluster-type org-shared --compute auto --node-env production

# 5. The addresses.
forklaunch app website --environment demo --region us-west-2   # the website
forklaunch deploy info -e demo -r us-west-2                    # each service

# 6. Scheduled calls (a service must be deployed once before it can have any),
#    then deploy again so they are created. Times are UTC.
forklaunch app schedule -e demo -r us-west-2 -s visits --set demo-reset \
  --schedule "cron(0 9 * * ? *)" --call /internal/demo/reset
forklaunch app schedule -e demo -r us-west-2 -s visits --set reminder-sweep \
  --schedule "rate(15 minutes)" --call /internal/reminders/sweep
forklaunch deploy create --release 0.1.0 --environment demo --region us-west-2 --node-env production

# 7. Load the demo (safe to repeat), and check the lock.
DEMO_SEED_SECRET='<seed secret>' node scripts/demo-seed.mjs --url https://<visits address>
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://<website address>/api/auth/sign-up/email \
  -H 'content-type: application/json' -H 'origin: https://<website address>' -d '{}'   # 404
```

What to know:

- `pricing` needs `TENANT_ID` and `STORAGE_ENCRYPTION_NAMESPACE`. The platform
  creates both (and its encryption key) once for the environment. If
  `environment status` still lists them, set them yourself and never change
  them afterwards: `forklaunch config set TENANT_ID=<a new UUID> -e demo -r us-west-2 -s pricing`
  and `forklaunch config set STORAGE_ENCRYPTION_NAMESPACE=pricing-records -e demo -r us-west-2 -s pricing`.
- If `environment status` lists a setting this app does not use (payments, for
  example), mark it so rather than inventing a value:
  `forklaunch config unset <NAME> -e demo -r us-west-2 [-s <service>] --yes`.
- The reminder sweep really sends: every sample visit in the next 24 hours gets
  one email and one text a day, to `@example.com` addresses and 555-01xx
  numbers that cannot receive them. Leave the `reminder-sweep` line out if the
  gateway should not be asked to deliver those.
- The website is whatever is in `website/` when the release is cut:
  `node scripts/build-website.mjs` rebuilds it from `apps/web`.
- Nothing above uses a database connection. Changing a demo password later is
  `config set`, a deploy, and the seed again.

## Publishing as a managed template (branch `managed-template`)

On this branch the app is published as the managed template
`launch-clinic-demo`: every customer gets a private copy with its own
services, databases and keys. Two things differ from the public demo:

- The website is built with `VITE_DEMO_LOCKED=false` (`apps/web/.env.production`),
  and each copy runs with `DEMO_LOCKED=false`, so a customer can create an
  account and a clinic. Sign-up is open to anyone who has a copy's address;
  closing it after the first owner is not built yet.
- Settings come from template variables, not `config set`. The platform
  supplies the database, cache, gateway and key settings for each copy.

```bash
forklaunch managed template create --slug launch-clinic-demo --name "Launch Clinic (demo template)" \
  --repo https://github.com/RohinBhargava/launch-clinic
forklaunch managed template update --slug launch-clinic-demo --cluster-type platform-shared --default-instance-size pico
# the same value in every copy
forklaunch managed template vars set --slug launch-clinic-demo --key DEMO_LOCKED  --kind static --value false
forklaunch managed template vars set --slug launch-clinic-demo --key JWT_ISSUER   --kind static --value launch-clinic-iam
forklaunch managed template vars set --slug launch-clinic-demo --key JWT_AUDIENCE --kind static --value launch-clinic-api
forklaunch managed template vars set --slug launch-clinic-demo --key BETTER_AUTH_BASE_PATH --kind static --value /api/auth --scope service --service iam
forklaunch managed template vars set --slug launch-clinic-demo --key ORDER_EVENT_QUEUE --kind static --value order-events --scope service --service ecommerce
# a different secret in every copy, derived by the platform (the demo seed is not used in a customer's copy)
for key in DEMO_MAPLE_PASSWORD DEMO_HARBOR_PASSWORD DEMO_BOTH_PASSWORD; do
  forklaunch managed template vars set --slug launch-clinic-demo --key $key --kind generated --generator 32-bytes-base64 --scope service --service iam
done
forklaunch managed template vars set --slug launch-clinic-demo --key DEMO_SEED_SECRET --kind generated --generator 32-bytes-base64 --scope service --service visits

forklaunch managed template publish --slug launch-clinic-demo --semver <version> --git-ref <full commit sha>
forklaunch managed template publish-template --slug launch-clinic-demo
forklaunch managed instance create --template launch-clinic-demo --region us-west-2
```

While the template exists, `forklaunch deploy create` for the single public
demo from this repository needs `--force`.

## More

- `src/modules/README.md`: the package workspace (`pnpm` commands run there; `forklaunch` commands run here).
- `apps/web/README.md`: the website.
