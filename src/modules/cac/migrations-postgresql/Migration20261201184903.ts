import { Migration } from '@mikro-orm/migrations';

export class Migration20261201184903 extends Migration {

  override name = 'Migration20261201184903';

  override up(): void | Promise<void> {
    this.addSql(`alter table "patient" drop constraint "patient_organization_id_mrn_unique";`);
    this.addSql(`alter table "patient" add "mrn_idx" text null;`);
    // On a small table the unique constraint is built here, holding the
    // write lock only for a moment; a large table gets it from
    // Migration20261201184905, which builds the index CONCURRENTLY first.
    this.addSql(`do $$ begin
  if (select count(*) from (select 1 from "patient" limit 10000) as sample) < 10000 then
    alter table "patient" add constraint "patient_organization_id_mrn_idx_unique" unique ("organization_id", "mrn_idx");
  end if;
end $$;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "patient" drop constraint if exists "patient_organization_id_mrn_idx_unique";`);
    this.addSql(`alter table "patient" drop column "mrn_idx";`);
    this.addSql(`alter table "patient" add constraint "patient_organization_id_mrn_unique" unique ("organization_id", "mrn");`);
  }

}
