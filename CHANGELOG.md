# Changelog

Notable changes to Launch Clinic. Releases are cut with
`forklaunch release create --version <version>` (see `docs/runbooks/release.md`);
the version here matches the release version.

## Unreleased

### Security and privacy
- The Rust pricing service and SDKs use a pinned ForkLaunch revision with
  serde_json 1.0.157. The previous release pinned 1.0.151.
- The offline test suite checks record access, clinic sessions, appointment
  reminders, vendor permissions, error labels and order erasure on each change.
- Assistant messages belong to a clinic and its author and are stored
  encrypted as health information, removed after a year.
- Patient record numbers in the coding service are encrypted, with a blind
  index for lookups.
- One list of the third parties that receive personal, health or payment
  data (`src/modules/core/vendors.ts`); health data is refused for any other.
- Auth-cache failures are logged instead of discarded.

### Reliability and scale
- The denial list is paginated with a server-side maximum; foreign keys in
  the coding service are indexed.
- Database pools have an explicit maximum, acquire and idle timeouts, and a
  statement timeout.

### Operations
- Metrics for business events, dependency calls, background jobs and
  security events; trace context and request ids cross service calls and
  queues.
- Commit message convention enforced by a hook and a pull request title check;
  branch protection, code owners and dependency audits as code.

## 0.1.0

First public demo release: visits, patients and reminders, medical coding
checks (cac), pricing, the clinic assistant and the shop.
