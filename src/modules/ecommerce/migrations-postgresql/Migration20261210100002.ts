import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';

// Every shop row is sealed under the store's own tenant. A migration keeps its
// own copy so it never changes with the app code.
const STORE_TENANT = 'ecommerce:store';
const BATCH = 500;

// Backfill for Migration20261210100000: copies each shopper id into
// customer_id_sealed, 500 rows per statement, then seals the copies and
// writes their blind indexes. The plaintext column is not touched, so the
// previous release keeps reading it. Idempotent: rows already copied are
// skipped.
export class Migration20261210100002 extends Migration {
  override name = 'Migration20261210100002';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
    for (const table of ['cart', 'order']) {
      for (;;) {
        const copied = (await execute(
          `update "${table}" set "customer_id_sealed" = "customer_id"
            where "id" in (select "id" from "${table}"
                            where "customer_id_sealed" is null and "customer_id" is not null
                            order by "id" limit ?)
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
      tenantIdsFor: () => [STORE_TENANT],
      log: (message) => this.config.getLogger().log('migrator', message)
    });
    const totals = rotationTotals(reports);
    if (totals.unreadable > 0) {
      throw new Error(
        `${totals.unreadable} value(s) could not be opened with any key in the ring; see the log for row ids`
      );
    }
  }

  // The plaintext column was never changed; clearing the copies is all there
  // is to undo.
  override async down(): Promise<void> {
    for (const table of ['cart', 'order']) {
      for (;;) {
        const cleared = (await this.execute(
          `update "${table}" set "customer_id_sealed" = null, "customer_id_sealed_idx" = null
            where "id" in (select "id" from "${table}" where "customer_id_sealed" is not null order by "id" limit ?)
            returning "id"`,
          [BATCH]
        )) as unknown[];
        if (cleared.length < BATCH) break;
      }
    }
  }
}
