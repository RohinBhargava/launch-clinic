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
the databases, runs every migration, starts every service and loads the demo
data. Run it again whenever you like: it restarts the services and never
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
| `./dev.sh seed` | Load the demo data again; scheduled sample visits move to today and tomorrow |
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
are checked against fifteen public ICD-10-CM codes that `./dev.sh` loads from
`src/modules/cac/persistence/sample-data`; that folder's README says how to
load the full CDC file.

The coding service receives codes, units, the visit date and the patient's id.
It never receives a name, a date of birth or the note.

### Settings that matter

| Setting (`.env`) | Meaning |
| --- | --- |
| `POSTGRES_PORT` | Port PostgreSQL is published on (default 5432) |
| `CORS_ORIGINS` | Websites allowed to call the services, comma-separated. Locally the website on `http://localhost:5199`; when deployed, the website's public address |
| `JWT_ISSUER`, `JWT_AUDIENCE` | The issuer and audience IAM writes into every session token, and that `pricing` checks |
| `HMAC_SECRET_KEY` | The one key services use to call each other |
| `PRICING_TENANT_ID` | The tenant the fee schedule is loaded for. It is one schedule for the whole deployment, so every clinic is priced from it |

## More

- `src/modules/README.md`: the package workspace (`pnpm` commands run there; `forklaunch` commands run here).
- `apps/web/README.md`: the website.
