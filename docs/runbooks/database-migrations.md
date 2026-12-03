# Database migrations

- Create: change the entity, then `pnpm --dir src/modules/<service> migrate:create`
  against a database at the current schema. Review the SQL.
- Every migration has `up()` and `down()`. `down()` returns the schema (and,
  for data migrations, the data) to what the previous release expects.
- Changing a field's classification (for example `none` to `phi`) is an
  expand/contract change, never a seal in place: the release still running
  during the deploy reads that column as plaintext. Map the property to a new
  `<column>_sealed` column (`.fieldName(...)`), keep the old column as a
  plaintext `legacy*` property kept current by `LegacyPlaintextSubscriber`
  (`@launch-clinic/core`), read with `readSealed(sealed, legacy)`, and backfill
  by copying into the new column in batches and sealing the copies
  (`reencryptEncryptedColumns`, see `.claude/skills/encryption-key-rotation`).
  Leave the old column, its constraints and its values alone until the
  contract step.
- Migrations run on deploy (`migrate:production` in each service image).
  Long index builds on large tables: use `create index concurrently` in a
  migration of its own.
- Test both directions locally before merging: `migrate:up`, `migrate:down`,
  `migrate:up`.

## Expand and contract

A change the running version cannot write against ships in two releases:

1. **Expand** (this release): add the new columns nullable (or with a
   default), keep everything the old version writes valid, and make the new
   code write the new columns. Backfill in batches if old rows need values.
2. **Contract** (the next release, once no running writer omits them):
   deal with rows the old version left behind, then add the `NOT NULL`
   constraint or drop the old column.

Pending contract steps:

- Assistant: done in `Migration20261203034143` (deletes messages with no
  clinic or author, copies and seals any message still only in plaintext,
  drops `assistant_record.message`, sets `organization_id`, `user_id` and
  `message_sealed` not null; the assistant's `legacyMessage`, its
  `LegacyPlaintextSubscriber` and `readSealed` fallback are gone). It ships
  only once every assistant instance runs the expand release.
- IAM and cac encrypted columns, including `encounter.visit_date`: done in
  iam and cac `Migration20261203120000` (each copies and seals any value
  still only in plaintext, then drops the plaintext columns and the old
  `user_email_unique` / `patient_organization_id_mrn_unique` constraints and
  sets the required sealed columns not null). The `legacy*` properties,
  `legacyPlaintextCopies.ts`, the `LegacyPlaintextSubscriber` registrations,
  the `readSealed` fallbacks and the legacy email and MRN lookups are gone.
  Shipped once the demo ran the expand release (0.1.7) everywhere. The Day 19
  managed instances run an older template with neither step: their upgrade
  applies the expand and contract migrations in order, which is safe only
  with no instance of the old release left running (stop, migrate, start,
  not a rolling deploy).

`LegacyPlaintextSubscriber` and `readSealed` stay in `@launch-clinic/core`
for the next field that becomes encrypted. The procedure:

1. Expand: map the property to a new `<column>_sealed` column, keep the old
   column as a plaintext `legacy*` property kept current by
   `LegacyPlaintextSubscriber`, read with `readSealed(sealed, legacy)`, and
   backfill (copy in batches, then `reencryptEncryptedColumns`).
2. Contract, once no instance of the old release is left: copy and seal what
   the old release wrote during the rollout, drop the plaintext columns and
   their constraints, set required sealed columns not null, and remove the
   legacy code (see the two contract migrations above).

## Pending contract steps (next release)

- visits: drop `phi_audit_event.record_id`, `phi_audit_event.previous_values`
  and the old `(organization_id, record_id, occurred_at)` index, once every
  visits instance writes audit links (`phi_audit_link`).
