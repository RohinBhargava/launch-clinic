import { Migration } from '@mikro-orm/migrations';

// Indexes for the job list (newest first) and the worker's oldest-waiting
// poll. The queue table already holds rows, so they are built concurrently,
// outside a transaction, and queueing is never blocked while they build.
export class Migration20261202164626 extends Migration {
  override name = 'Migration20261202164626';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('reminders_event_record') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create index concurrently if not exists "reminders_event_record_created_at_index" on "reminders_event_record" ("created_at")`
    );
    await this.execute(
      `create index concurrently if not exists "reminders_event_record_waiting_created_at_index" on "reminders_event_record" ("created_at") where "processed" = false and "dead_lettered_at" is null`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "reminders_event_record_waiting_created_at_index"`
    );
    await this.execute(
      `drop index concurrently if exists "reminders_event_record_created_at_index"`
    );
  }
}
