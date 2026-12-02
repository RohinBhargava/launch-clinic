import { Migration } from '@mikro-orm/migrations';

// The one-waiting-job-per-visit index on a queue too large for
// Migration20261202155354 to index in place: built concurrently, outside a
// transaction, so queueing is never blocked while it builds.
export class Migration20261202155355 extends Migration {
  override name = 'Migration20261202155355';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('reminders_event_record') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create unique index concurrently if not exists "reminders_event_record_waiting_visit_unique" on "reminders_event_record" ("visit_id") where "processed" = false and "dead_lettered_at" is null`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "reminders_event_record_waiting_visit_unique"`
    );
  }
}
