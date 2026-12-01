import { Migration } from '@mikro-orm/migrations';

// The job table's retry and dead-letter indexes, built CONCURRENTLY so the
// worker and the API keep writing jobs while they build. Outside a
// transaction, as CONCURRENTLY requires; each statement is safe to repeat.
// When every migration runs in one uncommitted transaction (a database
// created from scratch in tests), the table is not visible here and there is
// nothing to do.
export class Migration20261201201745 extends Migration {
  override name = 'Migration20261201201745';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('reminders_event_record') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create index concurrently if not exists "reminders_event_record_next_attempt_at_index" on "reminders_event_record" ("next_attempt_at");`
    );
    await this.execute(
      `create index concurrently if not exists "reminders_event_record_dead_lettered_at_index" on "reminders_event_record" ("dead_lettered_at");`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "reminders_event_record_dead_lettered_at_index";`
    );
    await this.execute(
      `drop index concurrently if exists "reminders_event_record_next_attempt_at_index";`
    );
  }
}
