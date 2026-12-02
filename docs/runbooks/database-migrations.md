# Database migrations

- Create: change the entity, then `pnpm --dir src/modules/<service> migrate:create`
  against a database at the current schema. Review the SQL.
- Every migration has `up()` and `down()`. `down()` returns the schema (and,
  for data migrations, the data) to what the previous release expects.
- Changing a field's classification (for example `none` to `phi`) needs a
  data migration that seals existing rows (`reencryptEncryptedColumns`, see
  `.claude/skills/encryption-key-rotation`), in its own migration after the
  schema change, with a `down()` that opens them again.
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

- `assistant_record.organization_id` and `user_id` (expanded in assistant
  `Migration20261201100000`): delete rows with no clinic (written before
  messages were clinic-owned), then `alter column ... set not null` on both,
  and drop `.nullable()` from `AssistantRecord`.
- `encounter.visit_date` → `visit_date_sealed` (expanded in cac
  `Migration20261201214402`/`214403`): copy and seal any encounter whose
  `visit_date_sealed` is null (rows the old release wrote during the rollout,
  same batched copy as `214403`), then `alter column "visit_date_sealed" set
  not null` and drop `visit_date`.

## Pending contract steps (next release)

- visits: drop `phi_audit_event.record_id`, `phi_audit_event.previous_values`
  and the old `(organization_id, record_id, occurred_at)` index, once every
  visits instance writes audit links (`phi_audit_link`).
