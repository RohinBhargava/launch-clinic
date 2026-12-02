import { Migration } from '@mikro-orm/migrations';

const UUID = /^[0-9a-f-]{36}$/i;
const BATCH = 500;

// Moves the record each existing audit event names into phi_audit_link, 500
// events at a time, each batch committed on its own, and builds the
// (organization_id, occurred_at) index concurrently. The audit table refuses
// updates from the application; this migration lifts its trigger only inside
// each batch's own transaction, and only to clear record_id on the events
// whose link it has just written.
export class Migration20261202164924 extends Migration {
  override name = 'Migration20261202164924';

  override isTransactional(): boolean {
    return false;
  }

  private async visible(): Promise<boolean> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('phi_audit_event') is not null and to_regclass('phi_audit_link') is not null as visible`
    )) as Array<{ visible: boolean }>;
    return visible;
  }

  private async withoutTrigger(statement: string): Promise<void> {
    await this.execute(
      `begin;
       alter table "phi_audit_event" disable trigger "append_only";
       ${statement};
       alter table "phi_audit_event" enable trigger "append_only";
       commit;`
    );
  }

  override async up(): Promise<void> {
    if (!(await this.visible())) return;
    await this.execute(
      `create index concurrently if not exists "phi_audit_event_organization_id_occurred_at_index" on "phi_audit_event" ("organization_id", "occurred_at")`
    );
    for (;;) {
      const linked = (await this.execute(
        `insert into "phi_audit_link" ("id", "created_at", "updated_at", "organization_id", "audit_event_id", "entity_type", "record_id")
         select gen_random_uuid(), now(), now(), e."organization_id", e."id"::text, e."entity_type", e."record_id"
           from "phi_audit_event" e
          where e."record_id" is not null
            and not exists (select 1 from "phi_audit_link" l where l."audit_event_id" = e."id"::text)
          limit ${BATCH}
         returning "audit_event_id"`
      )) as Array<{ audit_event_id: string }>;
      const ids = linked.map((row) => row.audit_event_id).filter((id) => UUID.test(id));
      const stale = (await this.execute(
        `select e."id"::text as id from "phi_audit_event" e
           join "phi_audit_link" l on l."audit_event_id" = e."id"::text
          where e."record_id" is not null
          limit ${BATCH}`
      )) as Array<{ id: string }>;
      const clear = [...new Set([...ids, ...stale.map((row) => row.id).filter((id) => UUID.test(id))])];
      if (clear.length > 0) {
        await this.withoutTrigger(
          `update "phi_audit_event" set "record_id" = null where "id" in (${clear.map((id) => `'${id}'`).join(',')})`
        );
      }
      if (linked.length === 0 && stale.length === 0) break;
    }
  }

  override async down(): Promise<void> {
    if (!(await this.visible())) return;
    for (;;) {
      const rows = (await this.execute(
        `select e."id"::text as id from "phi_audit_event" e
           join "phi_audit_link" l on l."audit_event_id" = e."id"::text
          where e."record_id" is null
          limit ${BATCH}`
      )) as Array<{ id: string }>;
      const ids = rows.map((row) => row.id).filter((id) => UUID.test(id));
      if (ids.length === 0) break;
      await this.withoutTrigger(
        `update "phi_audit_event" e set "record_id" = l."record_id"
           from "phi_audit_link" l
          where l."audit_event_id" = e."id"::text and e."id" in (${ids.map((id) => `'${id}'`).join(',')})`
      );
    }
    await this.execute(
      `drop index concurrently if exists "phi_audit_event_organization_id_occurred_at_index"`
    );
  }
}
