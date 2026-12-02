import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';

const BATCH = 500;

// Expand and backfill for sealing assistant messages. The release still
// running during the deploy reads and writes "message" as plaintext, so it
// stays (made nullable: both releases fill it on every write); this release
// writes the sealed message to "message_sealed" and keeps "message" current
// too. Existing messages that belong to a clinic are copied across, 500 rows
// per statement, and sealed under that clinic's key. Rows with no clinic are
// left for the contract step, which deletes them
// (docs/runbooks/database-migrations.md). Idempotent.
export class Migration20261202234500 extends Migration {
  override name = 'Migration20261202234500';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
    await execute(
      `alter table "assistant_record" add column if not exists "message_sealed" text null, alter column "message" drop not null;`
    );
    for (;;) {
      const copied = (await execute(
        `update "assistant_record" set "message_sealed" = "message"
          where "id" in (select "id" from "assistant_record"
                          where "message_sealed" is null and "message" is not null and "organization_id" is not null
                          order by "id" limit ?)
          returning "id"`,
        [BATCH]
      )) as unknown[];
      if (copied.length < BATCH) break;
    }
    const reports = await reencryptEncryptedColumns({
      em: this.getEntityManager(),
      execute,
      encryptor: FieldEncryptor.fromEnv(),
      log: (message) => this.config.getLogger().log('migrator', message)
    });
    const totals = rotationTotals(reports);
    if (totals.unreadable > 0) {
      throw new Error(
        `${totals.unreadable} value(s) could not be opened with any key in the ring; see the log for row ids`
      );
    }
  }

  // "message" was never changed: dropping the copy is all there is to undo.
  override async down(): Promise<void> {
    await this.execute(
      `alter table "assistant_record" drop column if exists "message_sealed", alter column "message" set not null;`
    );
  }
}
