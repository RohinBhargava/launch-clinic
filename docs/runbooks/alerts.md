# Alert runbook

Each alert in `src/modules/monitoring/alerts.json` (production, the
ForkLaunch platform) and `src/modules/monitoring/grafana-provisioning/alerting`
(local Grafana) links here.

First, for any alert: `forklaunch observe` shows the service's live health,
logs, metrics and traces (`forklaunch observe --help`). Logs carry
`trace_id` and `correlation.id`; follow one request across services by
either.

## error-rate
More than 5% (ALERT) or 20% (INCIDENT) of a service's requests failed.
1. `forklaunch observe` logs for the service, level error, last 15 minutes.
   Group by route.
2. If it started with a deploy, roll back (`rollback.md`) before digging.
3. If one dependency is failing (`dependency_call_errors_total` by
   `dependency`), see dependency-errors.

## latency
p95 above 1.5 s (ALERT) or 5 s (INCIDENT).
1. Check `dependency_call_duration_ms` by dependency: pricing, cac, the model
   gateway, Stripe/PayPal.
2. Check database load: statements are cut at 30 s (`statement_timeout`);
   pool waits fail after 5 s with "timeout exceeded when trying to connect".
3. Scale the service out if CPU-bound (`forklaunch deploy` compute settings).

## service-down / no-traffic
No requests served. Check `forklaunch deploy info` for the service's tasks,
then its startup log line (service name, version, commit). A crash loop on
start is usually a missing setting: `forklaunch environment status`.

## dependency-errors
A vendor or internal service is failing. Vendors are listed in
`src/modules/core/vendors.ts`; check their status pages. Internal: follow the
trace into the callee.

## dead-letter
Reminder jobs exhausted their retries (or failed with a non-retryable error).
See `reminders-dead-letter.md`: list them, fix the cause, requeue.

## queue-backlog
More than 500 reminder jobs waiting. Check the reminders worker is running
and not failing every job (`worker_jobs_total` by outcome).

## security-events
A burst of security events, most often failed sign-ins
(`security_events:auth.sign_in_failed`). Look at the `security_event` log lines:
the hashed account, the source address hash and its network show whether it
is one account (guessing) or many (credential stuffing). Better Auth's rate limits apply; block the
source at the edge if it continues, and follow `incident-response.md`.
