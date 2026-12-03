import { Migration } from '@mikro-orm/migrations';

// phi_audit_event gets a retention period (six years, then anonymized). The
// append-only trigger keeps refusing every delete and every change, except
// the one retention makes: marking a row anonymized once while clearing the
// legacy previous_values copy, with everything the row records unchanged.
export class Migration20261202214334 extends Migration {
  override name = 'Migration20261202214334';

  override up(): void | Promise<void> {
    this.addSql(`create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin if tg_op = 'DELETE' then
    raise exception 'phi_audit_event rows cannot be deleted';   end if;   if new.previous_values is null
    and new.retention_anonymized_at is not null
    and old.retention_anonymized_at is null
    and (new.id, new.created_at, new.organization_id, new.actor_id, new.action, new.recipient, new.entity_type, new.record_id, new.occurred_at, new.changed_fields::text, new.previous_values_digest)
      is not distinct from
      (old.id, old.created_at, old.organization_id, old.actor_id, old.action, old.recipient, old.entity_type, old.record_id, old.occurred_at, old.changed_fields::text, old.previous_values_digest)
  then
    return new;   end if;   raise exception 'phi_audit_event rows cannot be changed'; end; $$ language plpgsql;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin raise exception 'phi_audit_event rows cannot be changed or deleted'; end; $$ language plpgsql;`);
  }
}
