import { Migration } from '@mikro-orm/migrations';

const SMALL_TABLE_ROWS = 10_000;

const INDEXES: Array<[name: string, table: string, columns: string]> = [
  ['insurance_organization_id_index', 'insurance', '"organization_id"'],
  ['encounter_organization_id_index', 'encounter', '"organization_id"'],
  ['diagnosis_organization_id_index', 'diagnosis', '"organization_id"'],
  ['charge_organization_id_index', 'charge', '"organization_id"'],
  ['claim_organization_id_index', 'claim', '"organization_id"'],
  ['claim_organization_id_status_index', 'claim', '"organization_id", "status"'],
  ['denial_organization_id_worklist_status_created_at_index', 'denial', '"organization_id", "worklist_status", "created_at"'],
  ['remittance_organization_id_index', 'remittance', '"organization_id"']
];

// The PHI audit table refuses truncation, and deletion of any row younger
// than its six-year retention (updates were already refused). Tenant and
// worklist indexes are built here on small tables (see Migration20261201201137).
export class Migration20261201201136 extends Migration {

  override name = 'Migration20261201201136';

  override up(): void | Promise<void> {
    for (const [name, table, columns] of INDEXES) {
      this.addSql(`do $$ begin
  if (select count(*) from (select 1 from "${table}" limit ${SMALL_TABLE_ROWS}) as sample) < ${SMALL_TABLE_ROWS} then
    create index if not exists "${name}" on "${table}" (${columns});
  end if;
end $$;`);
    }

    this.addSql(`create or replace function "phi_audit_event_phi_audit_event_no_early_delete_fn"() returns trigger as $$ begin if old.occurred_at > now() - interval '6 years' then raise exception 'phi_audit_event rows are kept for six years'; end if; return old; end; $$ language plpgsql;`);
    this.addSql(`create trigger "phi_audit_event_no_early_delete" BEFORE DELETE on "phi_audit_event" for each ROW execute function "phi_audit_event_phi_audit_event_no_early_delete_fn"();`);
    this.addSql(`create or replace function "phi_audit_event_phi_audit_event_no_truncate_fn"() returns trigger as $$ begin raise exception 'phi_audit_event cannot be truncated'; end; $$ language plpgsql;`);
    this.addSql(`create trigger "phi_audit_event_no_truncate" BEFORE TRUNCATE on "phi_audit_event" for each STATEMENT execute function "phi_audit_event_phi_audit_event_no_truncate_fn"();`);

  }

  override down(): void | Promise<void> {
    for (const [name] of [...INDEXES].reverse()) {
      this.addSql(`drop index if exists "${name}";`);
    }

    this.addSql(`drop trigger if exists "phi_audit_event_no_early_delete" on "phi_audit_event";`);
    this.addSql(`drop function if exists "phi_audit_event_phi_audit_event_no_early_delete_fn"();`);
    this.addSql(`drop trigger if exists "phi_audit_event_no_truncate" on "phi_audit_event";`);
    this.addSql(`drop function if exists "phi_audit_event_phi_audit_event_no_truncate_fn"();`);

  }

}
