import { Migration } from '@mikro-orm/migrations';

export class Migration20261128205417 extends Migration {

  override name = 'Migration20261128205417';

  override up(): void | Promise<void> {
    this.addSql(`create table "reminders_event_record" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "visit_id" text not null, "organization_id" text not null, "processed" boolean not null, "retry_count" int not null, primary key ("id"));`);
    this.addSql(`create index "reminders_event_record_visit_id_index" on "reminders_event_record" ("visit_id");`);
    this.addSql(`create index "reminders_event_record_organization_id_index" on "reminders_event_record" ("organization_id");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "reminders_event_record" cascade;`);
  }
}
