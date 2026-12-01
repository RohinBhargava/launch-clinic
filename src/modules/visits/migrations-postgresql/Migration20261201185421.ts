import { Migration } from '@mikro-orm/migrations';

export class Migration20261201185421 extends Migration {

  override name = 'Migration20261201185421';

  override up(): void | Promise<void> {
    this.addSql(`create table "phi_audit_event" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" text not null, "actor_id" text not null, "action" text not null, "entity_type" text not null, "record_id" text not null, "occurred_at" timestamptz not null, "changed_fields" jsonb null, "previous_values" text null, primary key ("id"));`);
    this.addSql(`create index "phi_audit_event_organization_id_index" on "phi_audit_event" ("organization_id");`);
    this.addSql(`create index "phi_audit_event_actor_id_index" on "phi_audit_event" ("actor_id");`);
    this.addSql(`create index "phi_audit_event_organization_id_record_id_occurred_at_index" on "phi_audit_event" ("organization_id", "record_id", "occurred_at");`);

    this.addSql(`create index "patient_organization_id_created_at_index" on "patient" ("organization_id", "created_at");`);

    this.addSql(`create index "visit_patient_id_index" on "visit" ("patient_id");`);
    this.addSql(`create index "visit_status_index" on "visit" ("status");`);
    this.addSql(`create index "visit_organization_id_status_scheduled_at_index" on "visit" ("organization_id", "status", "scheduled_at");`);

    // The audit trail is append-only: a row can never be changed. Rows are
    // removed only by the retention run, after six years.
    this.addSql(`create or replace function "phi_audit_event_no_update"() returns trigger language plpgsql as $$
begin
  raise exception 'phi_audit_event rows cannot be changed';
end;
$$;`);
    this.addSql(`create trigger "phi_audit_event_no_update" before update on "phi_audit_event" for each row execute function "phi_audit_event_no_update"();`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop trigger if exists "phi_audit_event_no_update" on "phi_audit_event";`);
    this.addSql(`drop function if exists "phi_audit_event_no_update"();`);
    this.addSql(`drop table if exists "phi_audit_event" cascade;`);

    this.addSql(`drop index if exists "patient_organization_id_created_at_index";`);

    this.addSql(`drop index if exists "visit_patient_id_index";`);
    this.addSql(`drop index if exists "visit_status_index";`);
    this.addSql(`drop index if exists "visit_organization_id_status_scheduled_at_index";`);
  }

}
