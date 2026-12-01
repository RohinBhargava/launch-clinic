import { Migration } from '@mikro-orm/migrations';

// Visits: optimistic-lock version, booking idempotency key and summary
// status; the summary job table; the audit table becomes append-only (no
// update except clearing the replaced health values at retention, no delete).
// The idempotency key's unique index is built concurrently in
// Migration20261201200951.
export class Migration20261201200950 extends Migration {

  override name = 'Migration20261201200950';

  override up(): void | Promise<void> {
    this.addSql(`create table "visit_summary_job" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" text not null, "visit_id" text not null, "requested_by" text not null, "status" text not null, "attempts" int not null default 0, "next_attempt_at" timestamptz null, "last_error" text null, "correlation_id" text null, primary key ("id"));`);
    this.addSql(`create index "visit_summary_job_organization_id_index" on "visit_summary_job" ("organization_id");`);
    this.addSql(`create index "visit_summary_job_visit_id_index" on "visit_summary_job" ("visit_id");`);
    this.addSql(`create index "visit_summary_job_status_next_attempt_at_index" on "visit_summary_job" ("status", "next_attempt_at");`);

    this.addSql(`drop trigger if exists "phi_audit_event_no_update" on "phi_audit_event";`);
    this.addSql(`drop function if exists "phi_audit_event_no_update"();`);
    this.addSql(`create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin if tg_op = 'DELETE' then
    raise exception 'phi_audit_event rows cannot be deleted';   end if;   if new.previous_values is null
    and new.retention_anonymized_at is not null
    and (new.id, new.created_at, new.organization_id, new.actor_id, new.action, new.entity_type, new.record_id, new.occurred_at, new.changed_fields::text)
      is not distinct from
      (old.id, old.created_at, old.organization_id, old.actor_id, old.action, old.entity_type, old.record_id, old.occurred_at, old.changed_fields::text)
  then
    return new;   end if;   raise exception 'phi_audit_event rows cannot be changed'; end; $$ language plpgsql;`);
    this.addSql(`create trigger "append_only" BEFORE UPDATE OR DELETE on "phi_audit_event" for each ROW execute function "phi_audit_event_append_only_fn"();`);

    this.addSql(`alter table "visit" add "summary_status" text null, add "idempotency_key" text null, add "version" int not null default 1;`);

    this.addSql(`alter table "visit_summary_job" add constraint "visit_summary_job_status_check" check ("status" in ('pending', 'running', 'done', 'failed'));`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "visit_summary_job" cascade;`);

    this.addSql(`drop trigger if exists "append_only" on "phi_audit_event";`);
    this.addSql(`drop function if exists "phi_audit_event_append_only_fn"();`);
    this.addSql(`create or replace function "phi_audit_event_no_update"() returns trigger language plpgsql as $$
begin
  raise exception 'phi_audit_event rows cannot be changed';
end;
$$;`);
    this.addSql(`create trigger "phi_audit_event_no_update" before update on "phi_audit_event" for each row execute function "phi_audit_event_no_update"();`);

    this.addSql(`alter table "visit" drop column "summary_status", drop column "idempotency_key", drop column "version";`);
  }

}
