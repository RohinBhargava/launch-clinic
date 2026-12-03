import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  collectFallbackTenantIds,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';

type Execute = (sql: string, params?: unknown[]) => Promise<unknown>;

/** Rows opened per round trip when a migration turns sealed values back into plaintext. */
const SEALED_COLUMN_BATCH_SIZE = 500;

/**
 * Opens every sealed value of one column back to plaintext, a bounded page of
 * rows at a time in primary-key order, so a large table is never read or
 * updated in one statement. Used by down() of migrations that sealed a column.
 */
async function openSealedColumnInBatches(
  execute: Execute,
  encryptor: FieldEncryptor,
  table: string,
  column: string,
  batchSize = SEALED_COLUMN_BATCH_SIZE
): Promise<number> {
  let after = '00000000-0000-0000-0000-000000000000';
  let opened = 0;
  for (;;) {
    const rows = (await execute(
      `select "id", "organization_id", "${column}" as value from "${table}" where "id" > ? and "${column}" like 'v_:%' order by "id" limit ?`,
      [after, batchSize]
    )) as Array<{ id: string; organization_id: string; value: string }>;
    if (rows.length === 0) return opened;
    for (const row of rows) {
      const { plaintext } = encryptor.open(row.value, row.organization_id);
      await execute(`update "${table}" set "${column}" = ? where "id" = ?`, [
        plaintext,
        row.id
      ]);
      opened += 1;
    }
    after = rows[rows.length - 1].id;
  }
}

// Copies every existing encounter date of service into the new column as
// ISO 8601 UTC text, a bounded page at a time, then seals it under its
// organization's key (see Migration20261201214402). Idempotent.
export class Migration20261201214403 extends Migration {
  override name = 'Migration20261201214403';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
    for (;;) {
      const copied = (await execute(
        `update "encounter" set "visit_date_sealed" = to_char("visit_date" at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') where "id" in (select "id" from "encounter" where "visit_date_sealed" is null and "visit_date" is not null order by "id" limit ?) returning "id"`,
        [SEALED_COLUMN_BATCH_SIZE]
      )) as unknown[];
      if (copied.length < SEALED_COLUMN_BATCH_SIZE) break;
    }
    const reports = await reencryptEncryptedColumns({
      em: this.getEntityManager(),
      execute,
      encryptor: FieldEncryptor.fromEnv(),
      fallbackTenantIds: await collectFallbackTenantIds(execute),
      log: (message) => this.config.getLogger().log('migrator', message)
    });
    const totals = rotationTotals(reports);
    if (totals.unreadable > 0) {
      throw new Error(
        `${totals.unreadable} value(s) could not be opened with any key in the ring; see the log for row ids`
      );
    }
  }

  override async down(): Promise<void> {
    await openSealedColumnInBatches(
      (sql, params) => this.execute(sql, params),
      FieldEncryptor.fromEnv(),
      'encounter',
      'visit_date_sealed'
    );
  }
}
