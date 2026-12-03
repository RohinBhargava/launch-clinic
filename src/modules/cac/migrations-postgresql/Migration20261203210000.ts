import { Migration } from '@mikro-orm/migrations';

// Indexes for the list queries' filters and (created/scheduled/updated, id)
// order, so keyset paging reads them directly. On small tables they are built
// here, holding the write lock only for a moment; large tables get them from
// Migration20261203210001, which builds them CONCURRENTLY.
export class Migration20261203210000 extends Migration {
  override name = 'Migration20261203210000';

  override up(): void | Promise<void> {
    this.addSql(`do $$ begin
  if (select count(*) from (select 1 from "denial" limit 10000) as sample) < 10000 then
    create index if not exists "denial_organization_id_created_at_id_index" on "denial" ("organization_id", "created_at", "id");
    create index if not exists "denial_organization_id_worklist_status_created_at_id_index" on "denial" ("organization_id", "worklist_status", "created_at", "id");
  end if;
end $$;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop index if exists "denial_organization_id_worklist_status_created_at_id_index";`);
    this.addSql(`drop index if exists "denial_organization_id_created_at_id_index";`);
  }
}
