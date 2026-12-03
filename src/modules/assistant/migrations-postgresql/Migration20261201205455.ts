import { Migration } from '@mikro-orm/migrations';

export class Migration20261201205455 extends Migration {

  override name = 'Migration20261201205455';

  override up(): void | Promise<void> {
    this.addSql(`create table "phi_audit_event" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" text not null, "actor_id" text not null, "action" text not null, "entity_type" text not null, "record_id" text not null, "occurred_at" timestamptz not null, primary key ("id"));`);
    this.addSql(`create index "phi_audit_event_organization_id_index" on "phi_audit_event" ("organization_id");`);
    this.addSql(`create index "phi_audit_event_actor_id_index" on "phi_audit_event" ("actor_id");`);
    this.addSql(`create index "phi_audit_event_organization_id_record_id_occurred_at_index" on "phi_audit_event" ("organization_id", "record_id", "occurred_at");`);

    this.addSql(`create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin raise exception 'phi_audit_event rows cannot be changed or deleted'; end; $$ language plpgsql;`);
    this.addSql(`create trigger "append_only" BEFORE UPDATE OR DELETE on "phi_audit_event" for each ROW execute function "phi_audit_event_append_only_fn"();`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop trigger if exists "append_only" on "phi_audit_event";`);
    this.addSql(`drop function if exists "phi_audit_event_append_only_fn"();`);
    this.addSql(`drop table if exists "phi_audit_event" cascade;`);
  }

}
