import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';

// Every IAM row is sealed under the identity-service context. A migration
// keeps its own copy so it never changes with the app code.
const AUTH_ENCRYPTION_CONTEXT = 'iam:identity-service:v1';
const BATCH = 500;
const LEGACY: Record<string, readonly string[]> = {
  user: ['email', 'name', 'first_name', 'last_name', 'image', 'phone_number'],
  invitation: ['email'],
  session: ['ip_address', 'user_agent']
};
const REQUIRED: Record<string, readonly string[]> = {
  user: ['email_sealed', 'name_sealed', 'first_name_sealed', 'last_name_sealed'],
  invitation: ['email_sealed']
};

// Contract step for the encrypted IAM columns (expanded by
// Migration20261201191218/191219; docs/runbooks/database-migrations.md,
// "Encrypted columns: run after the new release is fully rolled out"). Ship
// it only once no instance runs the release before the expand step: the demo
// runs the expand release (0.1.7) everywhere. The Day 19 managed instances
// run an older template that has neither step; their own upgrade applies
// both in order.
//
// 1. Values still only in a plaintext column (written by the older release
//    during the rollout) are copied to the sealed column in batches and
//    sealed, with their blind indexes.
// 2. The plaintext columns and the old unique constraint are dropped, and the
//    sealed columns that are required become NOT NULL.
//
// down() restores the columns' shape; it cannot put plaintext back, so the
// release before the expand step must not be redeployed after this runs.
export class Migration20261203120000 extends Migration {
  override name = 'Migration20261203120000';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
    for (const [table, columns] of Object.entries(LEGACY)) {
      for (const column of columns) {
        const present = (await execute(
          `select 1 from information_schema.columns where table_name = ? and column_name = ?`,
          [table, column]
        )) as unknown[];
        if (!present.length) continue;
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
    await execute(`alter table "user" drop constraint if exists "user_email_unique";`);
    for (const [table, columns] of Object.entries(LEGACY)) {
      await execute(
        `alter table "${table}" ${columns.map((column) => `drop column if exists "${column}"`).join(', ')};`
      );
    }
    for (const [table, columns] of Object.entries(REQUIRED)) {
      await execute(
        `alter table "${table}" ${columns.map((column) => `alter column "${column}" set not null`).join(', ')};`
      );
    }
  }

  override async down(): Promise<void> {
    for (const [table, columns] of Object.entries(REQUIRED)) {
      await this.execute(
        `alter table "${table}" ${columns.map((column) => `alter column "${column}" drop not null`).join(', ')};`
      );
    }
    for (const [table, columns] of Object.entries(LEGACY)) {
      await this.execute(
        `alter table "${table}" ${columns.map((column) => `add column if not exists "${column}" text null`).join(', ')};`
      );
    }
    await this.execute(
      `alter table "user" add constraint "user_email_unique" unique ("email");`
    );
  }
}
