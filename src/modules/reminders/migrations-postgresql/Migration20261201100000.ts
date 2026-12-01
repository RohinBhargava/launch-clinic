import { Migration } from '@mikro-orm/migrations';

export class Migration20261201100000 extends Migration {

  override name = 'Migration20261201100000';

  override up(): void | Promise<void> {
    this.addSql(`alter table "reminders_event_record" add column "next_attempt_at" timestamptz null, add column "dead_lettered_at" timestamptz null, add column "last_error" text null, add column "sent_at" timestamptz null, add column "trace_context" jsonb null;`);
    this.addSql(`create index "reminders_event_record_next_attempt_at_index" on "reminders_event_record" ("next_attempt_at");`);
    this.addSql(`create index "reminders_event_record_dead_lettered_at_index" on "reminders_event_record" ("dead_lettered_at");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop index if exists "reminders_event_record_dead_lettered_at_index";`);
    this.addSql(`drop index if exists "reminders_event_record_next_attempt_at_index";`);
    this.addSql(`alter table "reminders_event_record" drop column "next_attempt_at", drop column "dead_lettered_at", drop column "last_error", drop column "sent_at", drop column "trace_context";`);
  }

}
