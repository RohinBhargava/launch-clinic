import { Migration } from '@mikro-orm/migrations';

export class Migration20261128215036 extends Migration {

  override name = 'Migration20261128215036';

  override up(): void | Promise<void> {
    this.addSql(`create table "code_set_license" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" uuid not null, "code_set_type" text not null, "status" text not null default 'none', "signed_at" timestamptz null, primary key ("id"));`);
    this.addSql(`alter table "code_set_license" add constraint "code_set_license_organization_id_code_set_type_unique" unique ("organization_id", "code_set_type");`);
    this.addSql(`alter table "code_set_license" add constraint "code_set_license_code_set_type_check" check ("code_set_type" in ('icd10', 'hcpcs', 'cpt'));`);
    this.addSql(`alter table "code_set_license" add constraint "code_set_license_status_check" check ("status" in ('none', 'pending', 'active'));`);

    this.addSql(`create table "cpt_code" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" uuid not null, "code" text not null, "description" text not null, "effective_date" timestamptz null, primary key ("id"));`);
    this.addSql(`alter table "cpt_code" add constraint "cpt_code_organization_id_code_unique" unique ("organization_id", "code");`);

    this.addSql(`create table "hcpcs_code" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "code" text not null, "description" text not null, "effective_date" timestamptz null, primary key ("id"));`);
    this.addSql(`alter table "hcpcs_code" add constraint "hcpcs_code_code_unique" unique ("code");`);

    this.addSql(`create table "icd10_code" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "code" text not null, "description" text not null, "effective_date" timestamptz null, primary key ("id"));`);
    this.addSql(`alter table "icd10_code" add constraint "icd10_code_code_unique" unique ("code");`);

    this.addSql(`create table "patient" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" uuid not null, "mrn" text not null, "first_name" text null, "last_name" text null, "date_of_birth" text null, "address_line1" text null, "city" text null, "state" text null, "postal_code" text null, "phone_number" text null, "email" text null, "ssn" text null, primary key ("id"));`);
    this.addSql(`alter table "patient" add constraint "patient_organization_id_mrn_unique" unique ("organization_id", "mrn");`);

    this.addSql(`create table "insurance" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" uuid not null, "patient_id" uuid not null, "payer_name" text not null, "member_id" text not null, "group_number" text null, primary key ("id"));`);

    this.addSql(`create table "encounter" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" uuid not null, "patient_id" uuid not null, "provider_id" uuid not null, "visit_date" timestamptz not null, primary key ("id"));`);

    this.addSql(`create table "diagnosis" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" uuid not null, "encounter_id" uuid not null, "icd10_code" text not null, "line_number" int null, primary key ("id"));`);

    this.addSql(`create table "charge" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" uuid not null, "encounter_id" uuid not null, "procedure_code" text not null, "units" int not null, "amount" numeric(12,2) not null, "line_number" int null, primary key ("id"));`);

    this.addSql(`create table "claim" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" uuid not null, "patient_id" uuid not null, "encounter_id" uuid not null, "payer_id" uuid null, "status" text not null default 'draft', "code_set_type" text not null default 'mock', primary key ("id"));`);
    this.addSql(`alter table "claim" add constraint "claim_encounter_id_unique" unique ("encounter_id");`);
    this.addSql(`alter table "claim" add constraint "claim_status_check" check ("status" in ('draft', 'scrubbing', 'ready', 'submitted', 'accepted', 'denied', 'paid', 'void'));`);
    this.addSql(`alter table "claim" add constraint "claim_code_set_type_check" check ("code_set_type" in ('mock', 'cpt'));`);

    this.addSql(`create table "denial" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" uuid not null, "claim_id" uuid not null, "carc_code" text not null, "category" text not null, "message" text not null, "charge_line" int null, "code" text null, "worklist_status" text not null default 'open', "resolved_at" timestamptz null, primary key ("id"));`);
    this.addSql(`alter table "denial" add constraint "denial_category_check" check ("category" in ('ncci_ptp', 'ncci_mue', 'lcd_ncd', 'required_fields', 'eligibility'));`);
    this.addSql(`alter table "denial" add constraint "denial_worklist_status_check" check ("worklist_status" in ('open', 'resolved'));`);

    this.addSql(`create table "remittance" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" uuid not null, "claim_id" uuid not null, "paid_amount" numeric(12,2) not null, "carc_codes" varchar(255)[] null, "rarc_codes" varchar(255)[] null, "received_at" timestamptz not null, primary key ("id"));`);

    this.addSql(`alter table "insurance" add constraint "insurance_patient_id_foreign" foreign key ("patient_id") references "patient" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "encounter" add constraint "encounter_patient_id_foreign" foreign key ("patient_id") references "patient" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "diagnosis" add constraint "diagnosis_encounter_id_foreign" foreign key ("encounter_id") references "encounter" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "charge" add constraint "charge_encounter_id_foreign" foreign key ("encounter_id") references "encounter" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "claim" add constraint "claim_patient_id_foreign" foreign key ("patient_id") references "patient" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "claim" add constraint "claim_encounter_id_foreign" foreign key ("encounter_id") references "encounter" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "claim" add constraint "claim_payer_id_foreign" foreign key ("payer_id") references "insurance" ("id") on update cascade on delete set null;`);

    this.addSql(`alter table "denial" add constraint "denial_claim_id_foreign" foreign key ("claim_id") references "claim" ("id") on update cascade on delete cascade;`);

    this.addSql(`alter table "remittance" add constraint "remittance_claim_id_foreign" foreign key ("claim_id") references "claim" ("id") on update cascade on delete cascade;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "remittance" cascade;`);
    this.addSql(`drop table if exists "denial" cascade;`);
    this.addSql(`drop table if exists "claim" cascade;`);
    this.addSql(`drop table if exists "charge" cascade;`);
    this.addSql(`drop table if exists "diagnosis" cascade;`);
    this.addSql(`drop table if exists "encounter" cascade;`);
    this.addSql(`drop table if exists "insurance" cascade;`);
    this.addSql(`drop table if exists "patient" cascade;`);
    this.addSql(`drop table if exists "icd10_code" cascade;`);
    this.addSql(`drop table if exists "hcpcs_code" cascade;`);
    this.addSql(`drop table if exists "cpt_code" cascade;`);
    this.addSql(`drop table if exists "code_set_license" cascade;`);
  }
}
