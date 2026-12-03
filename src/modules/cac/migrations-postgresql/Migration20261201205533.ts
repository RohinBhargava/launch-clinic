import { Migration } from '@mikro-orm/migrations';

// The audit table becomes append-only: no row can be deleted, and the only
// change allowed is the six-year retention clearing the copy of replaced
// health values. The statement trigger that refuses TRUNCATE
// (Migration20261201201136) stays.
export class Migration20261201205533 extends Migration {

  override name = 'Migration20261201205533';

  override up(): void | Promise<void> {
    this.addSql(`drop trigger if exists "phi_audit_event_no_early_delete" on "phi_audit_event";`);
    this.addSql(`drop function if exists "phi_audit_event_phi_audit_event_no_early_delete_fn"();`);
    this.addSql(`drop trigger if exists "phi_audit_event_no_update" on "phi_audit_event";`);
    this.addSql(`drop function if exists "phi_audit_event_phi_audit_event_no_update_fn"();`);
    this.addSql(`create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin if tg_op = 'DELETE' then
    raise exception 'phi_audit_event rows cannot be deleted';   end if;   if new.previous_values is null
    and new.retention_anonymized_at is not null
    and (new.id, new.created_at, new.organization_id, new.actor_id, new.action, new.entity_type, new.record_id, new.occurred_at, new.changed_fields::text)
      is not distinct from
      (old.id, old.created_at, old.organization_id, old.actor_id, old.action, old.entity_type, old.record_id, old.occurred_at, old.changed_fields::text)
  then
    return new;   end if;   raise exception 'phi_audit_event rows cannot be changed'; end; $$ language plpgsql;`);
    this.addSql(`create trigger "append_only" BEFORE UPDATE OR DELETE on "phi_audit_event" for each ROW execute function "phi_audit_event_append_only_fn"();`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop trigger if exists "append_only" on "phi_audit_event";`);
    this.addSql(`drop function if exists "phi_audit_event_append_only_fn"();`);
    this.addSql(`create or replace function "phi_audit_event_phi_audit_event_no_early_delete_fn"() returns trigger as $$ begin if old.occurred_at > now() - interval '6 years' then raise exception 'phi_audit_event rows are kept for six years'; end if; return old; end; $$ language plpgsql;`);
    this.addSql(`create trigger "phi_audit_event_no_early_delete" BEFORE DELETE on "phi_audit_event" for each ROW execute function "phi_audit_event_phi_audit_event_no_early_delete_fn"();`);
    this.addSql(`create or replace function "phi_audit_event_phi_audit_event_no_update_fn"() returns trigger as $$ begin raise exception 'phi_audit_event rows cannot be changed'; end; $$ language plpgsql;`);
    this.addSql(`create trigger "phi_audit_event_no_update" BEFORE UPDATE on "phi_audit_event" for each ROW execute function "phi_audit_event_phi_audit_event_no_update_fn"();`);
  }

}
