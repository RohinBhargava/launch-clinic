import { Migration } from '@mikro-orm/migrations';

export class Migration20261201184903 extends Migration {

  override name = 'Migration20261201184903';

  override up(): void | Promise<void> {
    this.addSql(`alter table "patient" drop constraint "patient_organization_id_mrn_unique";`);
    this.addSql(`alter table "patient" add "mrn_idx" text null;`);
    this.addSql(`alter table "patient" add constraint "patient_organization_id_mrn_idx_unique" unique ("organization_id", "mrn_idx");`);

    this.addSql(`create index "insurance_patient_id_index" on "insurance" ("patient_id");`);

    this.addSql(`create index "encounter_patient_id_index" on "encounter" ("patient_id");`);

    this.addSql(`create index "diagnosis_encounter_id_index" on "diagnosis" ("encounter_id");`);

    this.addSql(`create index "charge_encounter_id_index" on "charge" ("encounter_id");`);

    this.addSql(`create index "claim_patient_id_index" on "claim" ("patient_id");`);
    this.addSql(`create index "claim_payer_id_index" on "claim" ("payer_id");`);

    this.addSql(`create index "denial_claim_id_index" on "denial" ("claim_id");`);

    this.addSql(`create index "remittance_claim_id_index" on "remittance" ("claim_id");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop index "charge_encounter_id_index";`);

    this.addSql(`drop index "claim_patient_id_index";`);
    this.addSql(`drop index "claim_payer_id_index";`);

    this.addSql(`drop index "denial_claim_id_index";`);

    this.addSql(`drop index "diagnosis_encounter_id_index";`);

    this.addSql(`drop index "encounter_patient_id_index";`);

    this.addSql(`drop index "insurance_patient_id_index";`);

    this.addSql(`alter table "patient" drop constraint "patient_organization_id_mrn_idx_unique";`);
    this.addSql(`alter table "patient" drop column "mrn_idx";`);
    this.addSql(`alter table "patient" add constraint "patient_organization_id_mrn_unique" unique ("organization_id", "mrn");`);

    this.addSql(`drop index "remittance_claim_id_index";`);
  }

}
