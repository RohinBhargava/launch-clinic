# Actions for the owner

Things the report card asks for that code in this repository cannot do on its
own: agreements, account settings, and decisions only the owner can make. Each
item says what to do and what it unlocks.

## Agreements

1. **Business associate agreements for every recipient of health data.**
   `src/modules/core/vendors.ts` lists who receives personal, health or payment
   data and under which agreement the app expects to send it
   (`forklaunch-model-gateway`, `forklaunch-evidence-engine`,
   `forklaunch-email-gateway`, `forklaunch-sms-gateway`: BAA). Confirm a signed BAA exists for each (with
   ForkLaunch, and through it the model provider), or remove `phi` from that
   recipient's `receives` list; the app then refuses to send it health data.
2. **Data processing agreements** with ForkLaunch (payments gateway), Stripe and
   PayPal. Keep the signed copies with the vendor list.
3. **Privacy policy and consent.** Publish a privacy notice that names the
   recipients above, and decide which processing is optional (for example
   visit summaries by a model, SMS reminders) so it can be put behind a
   recorded consent.

## GitHub settings

4. **Branch protection.** Apply the ruleset kept in code:
   `scripts/apply-branch-protection.sh RohinBhargava/launch-clinic` (needs a
   repository admin; rulesets on a private repository need a paid GitHub
   plan). Check it later with `--check`.
5. **Commit hook.** Everyone runs `pnpm install` once so the `commit-msg` hook
   is installed.

## ForkLaunch platform settings

6. **Alerts that reach a person.** For each environment:
   `ALERT_EMAIL=<on-call address> node scripts/apply-alerts.mjs --env <environment>`
   (optionally `ALERT_SLACK_WEBHOOK_URL`). This creates the notifier and the
   rules in `src/modules/monitoring/alerts.json`.
7. **Staging before production, and approval for production.** The
   `Release` workflow deploys staging, then production behind the GitHub
   `production` environment: in the repository settings create the
   `staging` and `production` environments, add required reviewers to
   `production`, and add a `FORKLAUNCH_TOKEN` secret (`forklaunch login
   --token`). On the platform side, create a
   `staging` environment and require deployment approval on the production
   (and `demo`) environment so a second person signs off each deploy
   (`forklaunch environment --help`, approval config; see
   `docs/runbooks/release.md`). Approval needs a second organization member.
8. **More than one instance, and autoscaling.** Set production compute for
   each service to at least two instances with autoscaling
   (`forklaunch deploy create ... --compute`), so one task failing does not
   take a service down.
9. **Encrypted traffic between services.** Visits reaches pricing by service
   name over the platform's private network in plain HTTP
   (`src/modules/visits/domain/utils/pricingClient.util.ts`). Ask ForkLaunch
   for TLS (or a service mesh) on the private network; then remove the
   private-network exception.
10. **Backups.** Confirm the environment's database backups and snapshots are
    encrypted and how long they are kept, and record it in
    `docs/runbooks/rollback.md`.
11. **Evidence server address.** The assistant only connects to the
    evidence engine at a host listed for it in `src/modules/core/vendors.ts`
    (`evidence.forklaunch.com`). If `EVIDENCE_MCP_URL` points elsewhere, add
    that host to the list (after confirming the BAA covers it); until then
    the assistant runs without evidence tools and logs why.
12. **Audit archiver login (cac and visits databases).** The audit tables
    (`phi_audit_event`, `phi_record_history`) refuse every delete from the
    application's own login. Rows past six years can be deleted only by a
    login in the `phi_audit_archiver` group (the cac and visits migrations
    create the group when the migration login may create roles; otherwise
    create it: `create role phi_audit_archiver nologin`). Create a separate
    login in that group with `select, delete` on those two tables, store its
    name and password as `PHI_AUDIT_ARCHIVER_DB_USER` and
    `PHI_AUDIT_ARCHIVER_DB_PASSWORD` on the cac and visits retention tasks
    only (never the services), and the daily retention run disposes of rows
    past six years with it. Without it those rows are simply kept.

## Policies to decide

12. **Two-step sign-in for owners and admins.** It is available to every user
    (account screen). Decide whether to require it for owners and admins; it
    stays off on the locked public demo so visitors cannot lock the shared
    accounts.
13. **On-call.** Name who is paged (item 6) and who owns incidents
    (`docs/runbooks/incident-response.md`).
14. **Error tracking.** Server errors go to the ForkLaunch logs and alerts;
    browser errors are logged in the browser only. If a tracker (for example
    Sentry) is wanted, choose it, sign its DPA, and add it to
    `src/modules/core/vendors.ts`.
15. **Access reviews.** Review clinic owners and admins every quarter.

## Framework items (ForkLaunch, not this repository)

- The Rust framework depends on `chrono` (RUSTSEC-2026-0543, unmaintained, no
  fixed version) and generates SDK manifests that pin TypeScript 5.9.3.
- `forklaunch score`'s `better-auth-encryption-context` check does not
  recognize this app's `createAuthEncryptionOrm` wiring.
- Contract-based services (iam, visits, reminders, assistant) cannot pass a
  shared `nonceStore` to `bindRuntimeAuth`: the CLI's contract exporter
  (1.39 and 1.41.1) rejects any binding key other than credentials and
  resource decoding. cac and ecommerce use a Redis nonce store; the others
  keep the framework's per-process replay cache until the CLI allows it.
- The framework's HTTP instrumentation records full request URLs (query
  strings included) on spans; it has no hook in the app to drop them.
- The pricing (Rust) framework classifies fields only as none, pii, phi or
  pci and its contracts have no role restriction, so the fee schedule cannot
  be marked confidential business data or limited to named roles until the
  framework adds a confidential level.
- Calls between services (visits to pricing, the demo peers) use plain HTTP
  inside the private service network. Requiring HTTPS there needs TLS on
  service-to-service traffic from the platform; after that, drop the
  private-network exception in `visits/domain/utils/pricingClient.util.ts`.
- The platform dashboard's test-auth console reads the session token, the
  JWT and the email from the `/test-callback` redirect's URL fragment
  (`client/hooks/use-test-auth.ts` in forklaunch-platform). Moving them out of
  the URL (a one-time code exchanged by POST) needs that page changed too.
- The ecommerce blueprint's base types (`@forklaunch/implementation-ecommerce-base`)
  fix `Cart.customerId` and `Order.customerId` to plain strings, so they cannot
  be classified `pii` (encrypted, blind-indexed) without the framework's types
  allowing compliant fields there.
- The CLI's contract exporter (`forklaunch sdk build --service iam`) accepts
  only raw `app.internal` routes inside a delegated auth surface, while the
  report card asks for framework handlers there; the iam SDK cannot be
  regenerated until the exporter accepts framework routers in that spot.
- Website hosting gives an app no way to send response headers, and a
  `<meta>` content security policy cannot carry `frame-ancestors`, so the
  website cannot forbid framing at the header level. The platform change:
  the CloudFront `ResponseHeadersPolicy` in forklaunch-platform
  `src/modules/deployment-agent-worker/domain/services/templates/website.pulumi.ts`
  (`websiteResponseHeaders`) sets nosniff, referrer policy and HSTS only. Add
  `securityHeadersConfig.frameOptions: { frameOption: 'DENY', override: false }`
  (or `SAMEORIGIN`), ideally opt-in per app from `.forklaunch-website.json`
  (for example `{"version":1,"frameOptions":"DENY"}`) since some apps are
  meant to be embedded, plus a `contentSecurityPolicy` with
  `frame-ancestors 'none'` when set. Until then `apps/web/src/frameGuard.ts`
  refuses to render the app inside a frame.
- The framework creates its OpenTelemetry HTTP instrumentation internally,
  so the app cannot drop query strings or token-bearing paths
  (`/reset-password/:token`) from span attributes.
- `ComplianceDataService.export` builds the whole export in memory; a
  streamed or paged export needs a framework change.

## Deploy-time change to make

- **Visit summaries as their own worker (framework limit).** The summary
  worker has its own entrypoint (`src/modules/visits/worker.ts`,
  `SUMMARY_WORKER=separate`), but ForkLaunch can only deploy a worker for a
  module by making that module `type = "Worker"`, and the CLI then names the
  module's web component `<module>-server` (as `reminders-server` today).
  For visits that would rename the deployed `visits` service the web app, the
  demo and the managed-instance template address. A manifest cannot declare a
  second, separate component for the same module, so the web process keeps
  running the summary worker until ForkLaunch supports one (or a worker entry
  that keeps the service's name).
- **Assistant migration contract step.** `Migration20261203034143` (assistant)
  drops the plaintext `assistant_record.message` and makes `organization_id`,
  `user_id` and `message_sealed` NOT NULL. Before releasing it, confirm every
  assistant instance (demo, lab copies, managed instances) already runs the
  release with `Migration20261202234500`; after it, the release before that
  must not be redeployed (`docs/runbooks/database-migrations.md`).
- Development-only advisories (glob 10.5.0, minimatch 9.0.9 / 10.2.6) come
  from `testcontainers` → `archiver` → `archiver-utils` (latest still pins
  `glob@^10`) and `typedoc` (latest pins `minimatch@^10`). No released parent
  takes the fixed versions yet; they clear when those packages upgrade
  (no overrides or release-age exemptions used).

## Historical migrations (applied, immutable)

The six initial migrations (`Migration20261128*`) have run on the demo, lab
copies and managed instances, so they stay exactly as they are on `main`
even where a reviewer cites them (no `down()`, constraints and indexes added
later). Every schema change on this branch is a new migration: unique
constraints and indexes the initial migrations lack are added by later
migrations (built concurrently on existing tables), and rollback steps exist
for every migration written since.

### Pre-launch hardening: visits `Migration20261202160754`

This migration moves the replaced values (`previous_values`) out of
`phi_audit_event` into the erasable `phi_record_history`, keeping a keyed
digest on each audit row. To do that it briefly lifts the append-only trigger
and rewrites existing audit rows, 500 at a time, then reinstates the trigger.
Rohin decided to keep it (2026-12-02) as pre-launch hardening: the app holds no
real data yet, and the migration has only run on scratch databases. It is a
one-time move, not a pattern: after launch, audit rows are never rewritten,
and any later change to the audit trail must leave existing rows as they are.
