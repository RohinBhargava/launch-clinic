import { Migration } from '@mikro-orm/migrations';
import { FieldEncryptor } from '@forklaunch/core/persistence';
import { createHmac } from 'node:crypto';

// Same digest as domain/utils/phiAudit.util.ts at the time of this migration;
// a migration keeps its own copy so it never changes with the app code.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object')
    return `{${Object.keys(value as Record<string, unknown>)
      .sort()
      .map(
        (key) =>
          `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`
      )
      .join(',')}}`;
  return JSON.stringify(value ?? null);
}
function previousValuesDigest(auditEventId: string, values: Record<string, unknown>): string {
  return createHmac('sha256', process.env.HMAC_SECRET_KEY ?? '')
    .update(`${auditEventId}\n${canonical(values)}`)
    .digest('hex');
}

const BATCH = 500;

// The audit trail stops holding health data: the values a change replaced
// move to phi_record_history (one row per audit event, same ciphertext), the
// audit row keeps a keyed digest of them, and the append-only trigger then
// refuses every update and delete of an audit row. The move runs in batches.
// The emptied previous_values column stays until a later release drops it, so
// the release still running during a rolling deploy can keep writing.
export class Migration20261202160754 extends Migration {
  override name = 'Migration20261202160754';

  override async up(): Promise<void> {
    await this.execute(`create table "phi_record_history" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" text not null, "audit_event_id" text not null, "entity_type" text not null, "record_id" text not null, "previous_values" text not null, primary key ("id"));`);
    await this.execute(`create index "phi_record_history_organization_id_index" on "phi_record_history" ("organization_id");`);
    await this.execute(`alter table "phi_record_history" add constraint "phi_record_history_audit_event_id_unique" unique ("audit_event_id");`);
    await this.execute(`create index "phi_record_history_organization_id_record_id_index" on "phi_record_history" ("organization_id", "record_id");`);
    await this.execute(`drop trigger if exists "append_only" on "phi_audit_event";`);
    await this.execute(`drop function if exists "phi_audit_event_append_only_fn"();`);
    await this.execute(`alter table "phi_audit_event" add column "previous_values_digest" text null;`);

    const encryptor = process.env.ENCRYPTION_KEY ? FieldEncryptor.fromEnv() : undefined;
    let after = '00000000-0000-0000-0000-000000000000';
    for (;;) {
      const rows = (await this.execute(
        `select "id"::text as id, "organization_id", "entity_type", "record_id", "previous_values"
           from "phi_audit_event"
          where "previous_values" is not null and "id" > ?
          order by "id" limit ${BATCH}`,
        [after]
      )) as Array<{ id: string; organization_id: string; entity_type: string; record_id: string; previous_values: string }>;
      for (const row of rows) {
        let digest: string | null = null;
        try {
          if (encryptor) {
            const opened = encryptor.open(row.previous_values, row.organization_id);
            digest = previousValuesDigest(row.id, JSON.parse(opened.plaintext));
          }
        } catch (error) {
          this.config
            .getLogger()
            .warn(
              'migrator',
              `audit event ${row.id}: replaced values could not be opened; kept without a digest (${error instanceof Error ? error.name : 'error'})`
            );
        }
        await this.execute(
          `insert into "phi_record_history" ("id", "created_at", "updated_at", "organization_id", "audit_event_id", "entity_type", "record_id", "previous_values")
           values (gen_random_uuid(), now(), now(), ?, ?, ?, ?, ?)`,
          [row.organization_id, row.id, row.entity_type, row.record_id, row.previous_values]
        );
        await this.execute(
          `update "phi_audit_event" set "previous_values_digest" = ?, "previous_values" = null where "id" = ?`,
          [digest, row.id]
        );
      }
      if (rows.length < BATCH) break;
      after = rows[rows.length - 1].id;
    }

    await this.execute(`create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin raise exception 'phi_audit_event rows cannot be changed or deleted'; end; $$ language plpgsql;`);
    await this.execute(`create trigger "append_only" BEFORE UPDATE OR DELETE on "phi_audit_event" for each ROW execute function "phi_audit_event_append_only_fn"();`);
  }

  override async down(): Promise<void> {
    await this.execute(`drop trigger if exists "append_only" on "phi_audit_event";`);
    await this.execute(`drop function if exists "phi_audit_event_append_only_fn"();`);
    // Copy the replaced values back 500 history rows at a time.
    let restoredAfter = '';
    for (;;) {
      const batch = (await this.execute(
        `select "audit_event_id" from "phi_record_history"
          where "audit_event_id" > ? order by "audit_event_id" limit 500`,
        [restoredAfter]
      )) as Array<{ audit_event_id: string }>;
      if (batch.length === 0) break;
      await this.execute(
        `update "phi_audit_event" e set "previous_values" = h."previous_values"
           from "phi_record_history" h
          where h."audit_event_id" = e."id"::text
            and h."audit_event_id" = any(?::text[])`,
        [batch.map((row) => row.audit_event_id)]
      );
      if (batch.length < 500) break;
      restoredAfter = batch[batch.length - 1].audit_event_id;
    }
    await this.execute(`alter table "phi_audit_event" drop column "previous_values_digest";`);
    await this.execute(`drop table if exists "phi_record_history" cascade;`);
    await this.execute(`create or replace function "phi_audit_event_append_only_fn"() returns trigger as $$ begin if tg_op = 'DELETE' then
    raise exception 'phi_audit_event rows cannot be deleted';   end if;   if new.previous_values is null
    and new.retention_anonymized_at is not null
    and (new.id, new.created_at, new.organization_id, new.actor_id, new.action, new.entity_type, new.record_id, new.occurred_at, new.changed_fields::text)
      is not distinct from
      (old.id, old.created_at, old.organization_id, old.actor_id, old.action, old.entity_type, old.record_id, old.occurred_at, old.changed_fields::text)
  then
    return new;   end if;   raise exception 'phi_audit_event rows cannot be changed'; end; $$ language plpgsql;`);
    await this.execute(`create trigger "append_only" BEFORE DELETE OR UPDATE on "phi_audit_event" for each ROW execute function "phi_audit_event_append_only_fn"();`);
  }
}
