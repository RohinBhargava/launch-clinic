import { Migration } from '@mikro-orm/migrations';

// The append-only audit trail of shop records holding personal data.
export class Migration20261202191221 extends Migration {

  override name = 'Migration20261202191221';

  override up(): void | Promise<void> {
    this.addSql(`create table "personal_data_audit_event" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "actor_id" text not null, "action" text not null, "entity_type" text not null, "record_id" text not null, "occurred_at" timestamptz not null, "changed_fields" jsonb null, primary key ("id"));`);
    this.addSql(`create index "personal_data_audit_event_actor_id_index" on "personal_data_audit_event" ("actor_id");`);
    this.addSql(`create index "personal_data_audit_event_entity_type_record_id_oc_61247_index" on "personal_data_audit_event" ("entity_type", "record_id", "occurred_at");`);

    this.addSql(`create or replace function "personal_data_audit_event_append_only_fn"() returns trigger as $$ begin raise exception 'personal_data_audit_event rows cannot be changed or deleted'; end; $$ language plpgsql;`);
    this.addSql(`create trigger "append_only" BEFORE UPDATE OR DELETE on "personal_data_audit_event" for each ROW execute function "personal_data_audit_event_append_only_fn"();`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop trigger if exists "append_only" on "personal_data_audit_event";`);
    this.addSql(`drop function if exists "personal_data_audit_event_append_only_fn"();`);
    this.addSql(`drop table if exists "personal_data_audit_event" cascade;`);
  }

}
