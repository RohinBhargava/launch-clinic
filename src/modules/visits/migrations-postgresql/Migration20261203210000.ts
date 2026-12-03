import { Migration } from '@mikro-orm/migrations';

// Indexes for the list queries' filters and (created/scheduled/updated, id)
// order, so keyset paging reads them directly. On small tables they are built
// here, holding the write lock only for a moment; large tables get them from
// Migration20261203210001, which builds them CONCURRENTLY.
export class Migration20261203210000 extends Migration {
  override name = 'Migration20261203210000';

  override up(): void | Promise<void> {
    this.addSql(`do $$ begin
  if (select count(*) from (select 1 from "patient" limit 10000) as sample) < 10000 and (select count(*) from (select 1 from "visit" limit 10000) as sample) < 10000 and (select count(*) from (select 1 from "visit_summary_job" limit 10000) as sample) < 10000 then
    create index if not exists "patient_organization_id_created_at_id_index" on "patient" ("organization_id", "created_at", "id");
    create index if not exists "visit_organization_id_scheduled_at_id_index" on "visit" ("organization_id", "scheduled_at", "id");
    create index if not exists "visit_patient_id_scheduled_at_index" on "visit" ("patient_id", "scheduled_at");
    create index if not exists "visit_summary_job_organization_id_status_updated_at_id_index" on "visit_summary_job" ("organization_id", "status", "updated_at", "id");
    create index if not exists "visit_summary_job_status_updated_at_index" on "visit_summary_job" ("status", "updated_at");
  end if;
end $$;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop index if exists "visit_summary_job_status_updated_at_index";`);
    this.addSql(`drop index if exists "visit_summary_job_organization_id_status_updated_at_id_index";`);
    this.addSql(`drop index if exists "visit_patient_id_scheduled_at_index";`);
    this.addSql(`drop index if exists "visit_organization_id_scheduled_at_id_index";`);
    this.addSql(`drop index if exists "patient_organization_id_created_at_id_index";`);
  }
}
