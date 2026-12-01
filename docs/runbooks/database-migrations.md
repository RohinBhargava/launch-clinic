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
