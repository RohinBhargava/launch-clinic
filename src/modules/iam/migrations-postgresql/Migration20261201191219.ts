import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  isEncryptedValue,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';
import { AUTH_ENCRYPTION_CONTEXT } from '../domain/utils/authEncryptionPolicy.util';

// The personal fields of users, invitations and sessions are now encrypted
// (Migration20261201191218 adds the email blind indexes). This seals every
// existing plaintext value under the identity-service context, the one Better
// Auth's adapter reads and writes IAM rows under, and writes the blind index
// of each email so sign-in keeps finding existing accounts. Values that are
// already sealed are left as they are, so the sweep is safe to repeat.
const SEALED_COLUMNS: Record<string, readonly string[]> = {
  user: ['email', 'name', 'first_name', 'last_name', 'image', 'phone_number'],
  invitation: ['email'],
  session: ['ip_address', 'user_agent']
};
const INDEXED: Record<string, string> = { user: 'email', invitation: 'email' };

export class Migration20261201191219 extends Migration {
  override name = 'Migration20261201191219';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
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

  override async down(): Promise<void> {
    // Back to plaintext, so the previous release can read and query them.
    const encryptor = FieldEncryptor.fromEnv();
    for (const [table, columns] of Object.entries(SEALED_COLUMNS)) {
      const list = columns.map((column) => `"${column}"`).join(', ');
      const BATCH = 500;
      let after = '';
      for (;;) {
        const rows = (await this.execute(
          `select "id", ${list} from "${table}" where "id"::text > ? order by "id"::text limit ?`,
          [after, BATCH]
        )) as Array<Record<string, string | null>>;
        for (const row of rows) {
          const plain = columns.map((column) => {
            const value = row[column];
            return value != null && isEncryptedValue(value)
              ? encryptor.open(value, AUTH_ENCRYPTION_CONTEXT).plaintext
              : value;
          });
          const assignments = columns
            .map((column) => `"${column}" = ?`)
            .concat(INDEXED[table] ? [`"${INDEXED[table]}_idx" = null`] : [])
            .join(', ');
          await this.execute(
            `update "${table}" set ${assignments} where "id" = ?`,
            [...plain, row.id]
          );
        }
        if (rows.length < BATCH) break;
        after = String(rows[rows.length - 1].id);
      }
    }
  }
}
