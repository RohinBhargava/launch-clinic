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
- `encounter.visit_date` → `visit_date_sealed` (expanded in cac
  `Migration20261201214402`/`214403`): copy and seal any encounter whose
  `visit_date_sealed` is null (rows the old release wrote during the rollout,
  same batched copy as `214403`), then `alter column "visit_date_sealed" set
  not null` and drop `visit_date` and `Encounter.legacyVisitDate`.

### Encrypted columns: run after the new release is fully rolled out

Run these only once no instance of the release before the encryption change
is left (check every service's running task definitions). Until then the old
release reads and writes the plaintext columns, and this release keeps them
current. Each is one release: a migration plus the code change.

1. Backfill again, for rows the old release wrote during the rollout: a
   migration that runs the same batched copy and seal as the expand step's
   backfill (iam `Migration20261201191219`, cac `184904` and `193316`,
   assistant `Migration20261202234500`; assistant's contract step is done,
   see above). It is idempotent.
2. Remove the plaintext copies from the code: the `legacy*` properties, the
   `persistence/legacyPlaintextCopies.ts` maps and the
   `LegacyPlaintextSubscriber` in each `mikro-orm.config.ts`, the `readSealed`
   fallbacks, the legacy email lookup in iam `betterAuthAdapter.util.ts` and
   the legacy MRN lookup in cac `encounterIntake.service.ts`. Make the sealed
   properties that were required non-nullable again.
3. `migrate:create` then gives the contract migration. Check it does exactly
   this and nothing else:
   - iam: drop `user_email_unique`; drop `user.email`, `name`, `first_name`,
     `last_name`, `image`, `phone_number`, `invitation.email`,
     `session.ip_address`, `user_agent`; set `user.email_sealed`,
     `name_sealed`, `first_name_sealed`, `last_name_sealed` and
     `invitation.email_sealed` not null.
   - cac: drop `patient_organization_id_mrn_unique`; drop `patient.mrn`,
     `diagnosis.icd10_code`, `charge.procedure_code`, `denial.message`,
     `denial.code`; set `patient.mrn_sealed`, `diagnosis.icd10_code_sealed`,
     `charge.procedure_code_sealed` and `denial.message_sealed` not null.
   Dropping columns takes a brief lock; `set not null` scans the table, so on
   a large table add a `check (... is not null) not valid` constraint,
   `validate` it, then `set not null`.

## Pending contract steps (next release)

- visits: drop `phi_audit_event.record_id`, `phi_audit_event.previous_values`
  and the old `(organization_id, record_id, occurred_at)` index, once every
  visits instance writes audit links (`phi_audit_link`).
