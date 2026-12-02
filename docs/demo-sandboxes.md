# Demo sandboxes

"Try the demo" on the landing page gives each visitor a private copy of the
demo: no password and no sign-up, one press. The copy is deleted a fixed time
later. This is what the "21 Days of ForkLaunch" posts link to.

## What a visitor gets

The visitor picks one of the three demo people: Maple Street front desk,
Harbor front desk, or the floating nurse who works at both. IAM then makes:

- two clinics (IAM organizations) named Maple Street Clinic and Harbor Family
  Practice, marked `metadata.demoSandbox = <sandbox id>`;
- three sign-ins for the three people, with addresses under
  `sandbox.launch-clinic.example` (a reserved domain: never a real mailbox);
- the same memberships as the shared demo (each front desk owns their clinic,
  the nurse is an editor at both);

and asks the visits service to write the demo's sample patients and visits
into the two clinics, with record ids of their own. It signs the visitor in as
the person they picked, in that person's clinic. A strip above every screen
says when the sandbox resets and lets the visitor become one of the other two
people in the same sandbox.

Sandboxes are ordinary tenants. The clinic walls that keep Maple Street and
Harbor apart (the framework's tenant filter on every `organizationId` table,
roles checked per clinic in IAM) keep every sandbox apart from every other and
from the shared demo. `visits/__test__/demoSandbox.test.ts` and
`iam/__test__/demoSandbox.test.ts` check that.

Every feature in the posts works inside a sandbox: patients and the private
fields, visits and the Rust price, reminders (into the sink, below), coding
and the claim check, the assistant and its approvals (it acts with the
visitor's own token, so it is inside the same walls). The shop works up to the
cart; paying is off (below).

## Constants

All in `src/modules/core/demo/sandbox.constants.ts`.

| | Value | Why |
| --- | --- | --- |
| Lifetime | 2 hours from creation, active or not | Long enough to read a post and try every feature; a fixed time is easy to show ("resets at 14:30") |
| Sweep | every 10 minutes (platform schedule) | An ended sandbox is signed out at once and gone within 10 minutes; longer than the 5-minute idle window, so the sweep alone never keeps the visits service awake |
| Live cap | 150 | Starting the 151st ends the oldest at once (signed out, deleted by the next sweep) |
| Per visitor | 5 new sandboxes an hour | Keyed by network address (stored only as an HMAC digest, cleared at the purge) |
| Everyone | 300 new sandboxes an hour | The backstop when addresses lie (X-Forwarded-For can be forged) |
| Per sweep | 25 deleted | The rest wait for the next sweep |
| AI allowance | 30 assistant turns, 20 visit summaries per sandbox | Bounds model spend; over it the request is refused before any model call |

## Ending and deleting

1. **End.** A sandbox ends when its time is up, when the cap pushes it out, or
   when making it failed halfway. Ending deletes every session of its three
   sign-ins. The website switches the strip to "This sandbox has been reset"
   at the reset time.
2. **Sweep.** The platform calls `POST /internal/demo-sandbox/sweep` on the
   visits service every 10 minutes (signed with `FORKLAUNCH_SCHEDULE_SECRET`).
   It asks IAM for ended sandboxes (`/internal/demo-sandbox/due`), deletes
   their rows in visits, then asks each of `cac`, `ecommerce`, `reminders` and
   `assistant` to delete theirs (`POST /internal/demo-sandbox/purge`, HMAC
   between services), and finally asks IAM to delete the sign-ins, sessions,
   accounts, memberships, teams and clinics (`/internal/demo-sandbox/purge-accounts`).
   If any service fails, IAM is not told, the sandbox stays due, and the next
   sweep tries again: every step is safe to repeat.
3. **Which rows.** Each service finds its tables from the ORM's metadata
   (every entity with an `organizationId`), so a table added later is purged
   without anyone listing it. Rows are deleted per clinic through an entity
   manager bound to that clinic (`wrapEmWithTenantContext`). The shop keys
   carts and orders by the shopper, so it also deletes by the sandbox's user
   ids. Pricing (Rust) keeps one fee schedule for the deployment and nothing
   per clinic. The assistant keeps nothing per clinic today; its purge route
   is there so anything it stores later is swept too.

Run a sweep by hand: `./dev.sh sandbox-sweep` locally, or
`DEMO_SEED_SECRET=... node scripts/demo-sandbox-sweep.mjs --url https://<visits address>`.

## Audit: the decision

The audit trail is append-only and the sandbox purge never touches it.

- The purge skips every audit entity: one whose name ends in `AuditEvent`,
  `AuditLog` or `AuditTrail`, or whose table has an append-only (delete-refusing)
  trigger (`isAuditEntity` in `core/demo/tenantPurge.ts`, tested in
  `core/__test__/demoSandbox.test.ts`). Nothing in the audit path is exempted,
  switched off or written differently for sandboxes.
- So sandbox audit rows stay in the ordinary audit tables, next to real ones,
  for their normal retention. They hold ids and actions, never health data or
  names.
- They are told apart by the sandbox registry, IAM's `demo_sandbox` table:
  one row per sandbox, kept after the purge (six years, the audit retention),
  with the organization and user ids, when it was made, ended and purged, why
  it ended, and how many rows each service deleted (`purge_report`). An audit
  reader joins `organization_id` against it. The registry holds no personal
  data; the visitor's address digest is cleared at the purge.
- The bulk delete itself is recorded once per sandbox (the registry row and a
  log line per service), not as one audit event per deleted row.

The alternative, a separate audit store for sandbox tenants, would need every
audit writer to know which tenants are sandboxes, which is exactly the kind of
branch in the real audit path we want to avoid.

## Outbound side effects

- **Email and texts: a sink.** On a locked demo (`DEMO_LOCKED=true`) the
  visits service and the reminders worker never hand a message to the
  gateway: `keepInDemoSink` (`core/demo/outboundSink.ts`) logs the channel and
  kind (never the address or the text) and returns a `demo-sink-…` message id,
  so the visit still shows its reminder as sent. Sandbox and shared-demo
  patients only ever have `@example.com` addresses and 555-01xx numbers, which
  would bounce. Locally with `DEMO_LOCKED=false`, messages still go to the
  gateway mock as before.
- **Payments: off in sandboxes.** The shop's browser routes recognise a
  sandbox shopper by the address in their session token. Payments status says
  "Paying is switched off in the demo sandbox", checkout answers 409 and
  payment setup 400. The catalog's stock and the Stripe account are shared by
  the whole deployment, so a visitor's checkout would reach other people.
  The shared password demo keeps its Stripe test-mode checkout.
- **AI allowance.** Each sandbox may use 30 assistant turns (a new task or an
  approve/deny decision) and 20 visit summaries, shared by its three people
  (`SANDBOX_AI_ALLOWANCE` in `core/demo/aiAllowance.ts`). Past that the
  assistant and the summary route answer 429 "This sandbox has used its AI
  allowance. Start a new one from the home page to keep going." and no model
  is called. The count lives in each service's Redis cache (ForkLaunch's
  `RateLimiter`), keyed by the sandbox id in the sign-in address, for longer
  than a sandbox lives. If the cache is unreachable the request is allowed;
  the creation limits and the live cap still bound the total. The shared
  password demo has no such cap.

## The shared demo

The three password accounts are untouched by sandboxes. Their nightly reset
(`demo-reset`, `POST /internal/demo/reset`) is unchanged and touches only the
two shared clinics; one difference worth knowing: it empties every cart,
sandbox carts included.
