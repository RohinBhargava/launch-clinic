import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';

const BATCH = 500;

// Contract step for assistant messages (expanded by Migration20261201100000
// and Migration20261202234500; docs/runbooks/database-migrations.md). Ship it
// only once every assistant instance runs the expand release, which writes
// the clinic, the author and the sealed message on every row.
//
// 1. Rows with no clinic or author (written before messages were
//    clinic-owned) cannot be bound to any tenant: they are deleted.
// 2. Any message still only in the plaintext "message" column (written by the
//    older release during the rollout) is copied into "message_sealed" in
//    batches and sealed under its clinic's key.
// 3. The plaintext column is dropped, and the three columns become NOT NULL.
//
// down() restores the columns' shape; it cannot put plaintext back, so the
// release before the expand step must not be redeployed after this runs.
export class Migration20261203034143 extends Migration {
  override name = 'Migration20261203034143';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
    for (;;) {
      const removed = (await execute(
        `delete from "assistant_record"
          where "id" in (select "id" from "assistant_record"
                          where "organization_id" is null or "user_id" is null
                          order by "id" limit ?)
          returning "id"`,
        [BATCH]
      )) as unknown[];
      if (removed.length < BATCH) break;
    }
    const legacy = (await execute(
      `select 1 from information_schema.columns
        where table_name = 'assistant_record' and column_name = 'message'`
    )) as unknown[];
    if (legacy.length) {
      for (;;) {
        const copied = (await execute(
          `update "assistant_record" set "message_sealed" = "message"
            where "id" in (select "id" from "assistant_record"
                            where "message_sealed" is null and "message" is not null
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
    await execute(
      `delete from "assistant_record" where "message_sealed" is null;`
    );
    await execute(
      `alter table "assistant_record" drop column if exists "message";`
    );
    await execute(
      `alter table "assistant_record" alter column "message_sealed" set not null, alter column "organization_id" set not null, alter column "user_id" set not null;`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `alter table "assistant_record" add column if not exists "message" text null, alter column "organization_id" drop not null, alter column "user_id" drop not null, alter column "message_sealed" drop not null;`
    );
  }
}
