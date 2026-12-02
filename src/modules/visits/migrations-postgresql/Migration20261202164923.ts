import { Migration } from '@mikro-orm/migrations';

// Expand step for audit events that name no patient: the record an event was
// about moves to phi_audit_link (deleted on erasure), and the event keeps a
// keyed reference (record_ref); a disclosure names its recipient. record_id becomes optional so the release
// still running keeps writing during a rolling deploy; Migration20261202164924
// moves existing links in batches. Dropping record_id is the contract step of
// a later release (docs/runbooks/database-migrations.md).
export class Migration20261202164923 extends Migration {
  override name = 'Migration20261202164923';

  override up(): void | Promise<void> {
    this.addSql(`create table "phi_audit_link" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" text not null, "audit_event_id" text not null, "entity_type" text not null, "record_id" text not null, primary key ("id"));`);
    this.addSql(`create index "phi_audit_link_organization_id_index" on "phi_audit_link" ("organization_id");`);
    this.addSql(`alter table "phi_audit_link" add constraint "phi_audit_link_audit_event_id_unique" unique ("audit_event_id");`);
    this.addSql(`create index "phi_audit_link_organization_id_record_id_index" on "phi_audit_link" ("organization_id", "record_id");`);
    this.addSql(`alter table "phi_audit_event" add "record_ref" text null, add "recipient" text null;`);
    this.addSql(`alter table "phi_audit_event" alter column "record_id" drop not null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "phi_audit_event" alter column "record_id" set not null;`);
    this.addSql(`alter table "phi_audit_event" drop column "recipient", drop column "record_ref";`);
    this.addSql(`drop table if exists "phi_audit_link" cascade;`);
  }
}
