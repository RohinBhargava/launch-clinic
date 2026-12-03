import { Migration } from '@mikro-orm/migrations';

const STRICT = `create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin raise exception 'phi_audit_event rows cannot be changed or deleted'; end; $$ language plpgsql;`;

const WITH_RETENTION = `create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin if tg_op = 'DELETE' then
    raise exception 'phi_audit_event rows cannot be deleted';   end if;   if new.previous_values is null
    and new.retention_anonymized_at is not null
    and old.retention_anonymized_at is null
    and (new.id, new.created_at, new.organization_id, new.actor_id, new.action, new.recipient, new.entity_type, new.record_id, new.occurred_at, new.changed_fields::text, new.previous_values_digest)
      is not distinct from
      (old.id, old.created_at, old.organization_id, old.actor_id, old.action, old.recipient, old.entity_type, old.record_id, old.occurred_at, old.changed_fields::text, old.previous_values_digest)
  then
    return new;   end if;   raise exception 'phi_audit_event rows cannot be changed'; end; $$ language plpgsql;`;

// The visits audit trail becomes strictly append-only: the trigger refuses
// every update and delete, including the retention mark it used to allow.
// The legacy previous_values column (emptied by Migration20261202160754, never
// written since: replaced values live in phi_record_history) is dropped, so an
// audit row holds no health data at all. The migration refuses to drop it if
// any row still holds a value, rather than lose a recorded value.
export class Migration20261203200000 extends Migration {
  override name = 'Migration20261203200000';

  override async up(): Promise<void> {
    const [{ held }] = (await this.execute(
      `select count(*)::int as held from "phi_audit_event" where "previous_values" is not null`
    )) as Array<{ held: number }>;
    if (held > 0) {
      throw new Error(
        `${held} audit row(s) still hold replaced values in previous_values; move them to phi_record_history first`
      );
    }
    await this.execute(STRICT);
    await this.execute(
      `alter table "phi_audit_event" drop column if exists "previous_values";`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `alter table "phi_audit_event" add column if not exists "previous_values" text null;`
    );
    await this.execute(WITH_RETENTION);
  }
}
