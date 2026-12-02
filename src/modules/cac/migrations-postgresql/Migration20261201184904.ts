import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  collectFallbackTenantIds,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';

const BATCH = 500;

// Backfill for Migration20261201184903: copies each plaintext MRN into
// "mrn_sealed", 500 rows per statement, then seals the copies under their
// organization's key and writes the blind index, so lookups by MRN find
// patients recorded before the change. "mrn" is not touched, so the previous
// release keeps reading it. Idempotent; the contract step runs it again for
// rows the previous release wrote during the rollout.
export class Migration20261201184904 extends Migration {
  override name = 'Migration20261201184904';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
    for (;;) {
      const copied = (await execute(
        `update "patient" set "mrn_sealed" = "mrn"
          where "id" in (select "id" from "patient" where "mrn_sealed" is null and "mrn" is not null order by "id" limit ?)
          returning "id"`,
        [BATCH]
      )) as unknown[];
      if (copied.length < BATCH) break;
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

  // "mrn" was never changed; clearing the copies, 500 rows per statement, is
  // all there is to undo.
  override async down(): Promise<void> {
    for (;;) {
      const cleared = (await this.execute(
        `update "patient" set "mrn_sealed" = null, "mrn_sealed_idx" = null
          where "id" in (select "id" from "patient" where "mrn_sealed" is not null or "mrn_sealed_idx" is not null order by "id" limit ?)
          returning "id"`,
        [BATCH]
      )) as unknown[];
      if (cleared.length < BATCH) break;
    }
  }
}
