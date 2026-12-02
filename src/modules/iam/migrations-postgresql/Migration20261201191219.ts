import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';

// Every IAM row is sealed under the identity-service context (the one Better
// Auth's adapter reads and writes under). A migration keeps its own copy so it
// never changes with the app code.
const AUTH_ENCRYPTION_CONTEXT = 'iam:identity-service:v1';
const BATCH = 500;
const SEALED: Record<string, readonly string[]> = {
  user: ['email', 'name', 'first_name', 'last_name', 'image', 'phone_number'],
  invitation: ['email'],
  session: ['ip_address', 'user_agent']
};

// Backfill for Migration20261201191218: copies each plaintext value into its
// *_sealed column, 500 rows per statement, then seals the copies and writes
// the email blind indexes. The plaintext columns are not touched, so the
// previous release keeps reading them. Idempotent: rows already copied are
// skipped, and the contract step runs it again for rows the previous release
// wrote during the rollout.
export class Migration20261201191219 extends Migration {
  override name = 'Migration20261201191219';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
    for (const [table, columns] of Object.entries(SEALED)) {
      for (const column of columns) {
        for (;;) {
          const copied = (await execute(
            `update "${table}" set "${column}_sealed" = "${column}"
              where "id" in (select "id" from "${table}"
                              where "${column}_sealed" is null and "${column}" is not null
                              order by "id" limit ?)
              returning "id"`,
            [BATCH]
          )) as unknown[];
          if (copied.length < BATCH) break;
        }
      }
    }
    const reports = await reencryptEncryptedColumns({
      em: this.getEntityManager(),
      execute,
      encryptor: FieldEncryptor.fromEnv(),
      tenantIdsFor: () => [AUTH_ENCRYPTION_CONTEXT],
      log: (message) => this.config.getLogger().log('migrator', message)
    });
    const totals = rotationTotals(reports);
    if (totals.unreadable > 0) {
      throw new Error(
        `${totals.unreadable} value(s) could not be opened with any key in the ring; see the log for row ids`
      );
    }
  }

  // The plaintext columns were never changed; clearing the copies, 500 rows
  // per statement, is all there is to undo.
  override async down(): Promise<void> {
    for (const [table, columns] of Object.entries(SEALED)) {
      const set = columns
        .map((column) => `"${column}_sealed" = null`)
        .concat(table === 'session' ? [] : [`"email_sealed_idx" = null`])
        .join(', ');
      const filled = columns
        .map((column) => `"${column}_sealed" is not null`)
        .join(' or ');
      for (;;) {
        const cleared = (await this.execute(
          `update "${table}" set ${set}
            where "id" in (select "id" from "${table}" where ${filled} order by "id" limit ?)
            returning "id"`,
          [BATCH]
        )) as unknown[];
        if (cleared.length < BATCH) break;
      }
    }
  }
}
