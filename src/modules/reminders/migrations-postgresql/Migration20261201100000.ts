import { Migration } from '@mikro-orm/migrations';

// Retry, dead-letter and delivery columns for reminder jobs. Their indexes are
// built concurrently in Migration20261201201745.
export class Migration20261201100000 extends Migration {

  override name = 'Migration20261201100000';

  override up(): void | Promise<void> {
    this.addSql(`alter table "reminders_event_record" add column "next_attempt_at" timestamptz null, add column "dead_lettered_at" timestamptz null, add column "last_error" text null, add column "sent_at" timestamptz null, add column "trace_context" jsonb null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "reminders_event_record" drop column "next_attempt_at", drop column "dead_lettered_at", drop column "last_error", drop column "sent_at", drop column "trace_context";`);
  }

}
