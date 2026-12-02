import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  collectFallbackTenantIds,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';

const BATCH = 500;
// Diagnosis codes, procedure codes and the denial text built from them are
// now health information. Each keeps its plaintext column for the release
// still running during the deploy, and gets a *_sealed column this release
// writes (keeping the plaintext one current too).
const COLUMNS: Array<[table: string, column: string, required: boolean]> = [
  ['diagnosis', 'icd10_code', true],
  ['charge', 'procedure_code', true],
  ['denial', 'message', true],
  ['denial', 'code', false]
];

// Expand and backfill: adds the *_sealed columns (the plaintext columns become
// nullable; both releases fill them on every write), copies each plaintext
// value across 500 rows per statement, then seals the copies under their
// organization's key. The plaintext columns are not changed. Idempotent; the
// contract step runs the backfill again for rows the previous release wrote
// during the rollout, then drops the plaintext columns
// (docs/runbooks/database-migrations.md).
export class Migration20261201193316 extends Migration {
  override name = 'Migration20261201193316';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
    for (const [table, column, required] of COLUMNS) {
      await execute(
        `alter table "${table}" add column if not exists "${column}_sealed" text null${required ? `, alter column "${column}" drop not null` : ''};`
      );
    }
    for (const [table, column] of COLUMNS) {
      for (;;) {
        const copied = (await execute(
          `update "${table}" set "${column}_sealed" = "${column}"
            where "id" in (select "id" from "${table}" where "${column}_sealed" is null and "${column}" is not null order by "id" limit ?)
            returning "id"`,
          [BATCH]
        )) as unknown[];
        if (copied.length < BATCH) break;
      }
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

  // The plaintext columns were never changed: dropping the copies is all
  // there is to undo.
  override async down(): Promise<void> {
    for (const [table, column, required] of COLUMNS) {
      await this.execute(
        `alter table "${table}" drop column if exists "${column}_sealed"${required ? `, alter column "${column}" set not null` : ''};`
      );
    }
  }
}
