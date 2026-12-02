import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  collectFallbackTenantIds,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';

// Patient.mrn is now encrypted with a blind index (Migration20261201184903
// adds mrn_idx). This seals every existing plaintext MRN under its
// organization's key and writes its blind index, so lookups by MRN keep
// finding patients recorded before the change. The sweep is idempotent.
export class Migration20261201184904 extends Migration {
  override name = 'Migration20261201184904';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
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
    // Back to plaintext MRNs, so the previous release can query them.
    const encryptor = FieldEncryptor.fromEnv();
    const BATCH = 500;
    let after = '00000000-0000-0000-0000-000000000000';
    for (;;) {
      const rows = (await this.execute(
        `select "id", "organization_id", "mrn" from "patient" where "mrn_idx" is not null and "id" > ? order by "id" limit ?`,
        [after, BATCH]
      )) as Array<{ id: string; organization_id: string; mrn: string }>;
      for (const row of rows) {
        const opened = encryptor.open(row.mrn, row.organization_id);
        await this.execute(
          `update "patient" set "mrn" = ?, "mrn_idx" = null where "id" = ?`,
          [opened.plaintext, row.id]
        );
      }
      if (rows.length < BATCH) break;
      after = rows[rows.length - 1].id;
    }
  }
}
