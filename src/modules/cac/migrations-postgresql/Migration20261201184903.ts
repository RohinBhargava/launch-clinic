import { Migration } from '@mikro-orm/migrations';

export class Migration20261201184903 extends Migration {

  override name = 'Migration20261201184903';

  override up(): void | Promise<void> {
    this.addSql(`alter table "patient" drop constraint "patient_organization_id_mrn_unique";`);
    this.addSql(`alter table "patient" add "mrn_idx" text null;`);
    this.addSql(`alter table "patient" add constraint "patient_organization_id_mrn_idx_unique" unique ("organization_id", "mrn_idx");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "patient" drop constraint "patient_organization_id_mrn_idx_unique";`);
    this.addSql(`alter table "patient" drop column "mrn_idx";`);
    this.addSql(`alter table "patient" add constraint "patient_organization_id_mrn_unique" unique ("organization_id", "mrn");`);
  }

}
