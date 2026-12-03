import { Migration } from '@mikro-orm/migrations';

// The coding audit trail becomes strictly append-only. From now on the values
// a change replaces go to the new phi_record_history table (erasable, kept
// six years), and the audit row keeps only their keyed digest; the trigger
// then refuses every update and delete of an audit row, retention included.
// Rows written before keep their previous_values exactly as recorded: past
// records are not rewritten.
export class Migration20261203200000 extends Migration {

  override name = 'Migration20261203200000';

  override up(): void | Promise<void> {
    this.addSql(`create table "phi_record_history" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" uuid not null, "audit_event_id" text not null, "entity_type" text not null, "record_id" text not null, "patient_id" uuid null, "previous_values" text not null, primary key ("id"));`);
    this.addSql(`create index "phi_record_history_organization_id_index" on "phi_record_history" ("organization_id");`);
    this.addSql(`alter table "phi_record_history" add constraint "phi_record_history_audit_event_id_unique" unique ("audit_event_id");`);
    this.addSql(`create index "phi_record_history_patient_id_index" on "phi_record_history" ("patient_id");`);
    this.addSql(`create index "phi_record_history_organization_id_record_id_index" on "phi_record_history" ("organization_id", "record_id");`);

    this.addSql(`alter table "phi_audit_event" add column if not exists "previous_values_digest" text null;`);
    this.addSql(`create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin raise exception 'phi_audit_event rows cannot be changed or deleted'; end; $$ language plpgsql;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "phi_record_history" cascade;`);

    this.addSql(`alter table "phi_audit_event" drop column if exists "previous_values_digest";`);
    this.addSql(`create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin if tg_op = 'DELETE' then
    raise exception 'phi_audit_event rows cannot be deleted';   end if;   if new.previous_values is null
    and new.retention_anonymized_at is not null
    and (new.id, new.created_at, new.organization_id, new.actor_id, new.action, new.entity_type, new.record_id, new.occurred_at, new.changed_fields::text)
      is not distinct from
      (old.id, old.created_at, old.organization_id, old.actor_id, old.action, old.entity_type, old.record_id, old.occurred_at, old.changed_fields::text)
  then
    return new;   end if;   raise exception 'phi_audit_event rows cannot be changed'; end; $$ language plpgsql;`);
  }

}
