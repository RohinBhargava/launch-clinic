import { Migration } from '@mikro-orm/migrations';

export class Migration20261128205101 extends Migration {

  override name = 'Migration20261128205101';

  override up(): void | Promise<void> {
    this.addSql(`create table "clinic" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" text not null, "name" text not null, "timezone" text not null, primary key ("id"));`);
    this.addSql(`alter table "clinic" add constraint "clinic_organization_id_unique" unique ("organization_id");`);

    this.addSql(`create table "patient" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" text not null, "name" text not null, "email" text not null, "phone" text not null, "date_of_birth" text not null, "notes" text null, primary key ("id"));`);
    this.addSql(`create index "patient_organization_id_index" on "patient" ("organization_id");`);
    this.addSql(`create index "patient_organization_id_created_at_index" on "patient" ("organization_id", "created_at");`);

    this.addSql(`create table "visit" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "organization_id" text not null, "patient_id" uuid not null, "scheduled_at" timestamptz not null, "visit_type" text not null, "duration_minutes" int not null, "status" text not null, "reason" text not null, "clinician_note" text null, "summary" text null, "codes" text null, "estimate_cents" int null, "reminder_sent_at" timestamptz null, primary key ("id"));`);
    this.addSql(`create index "visit_organization_id_index" on "visit" ("organization_id");`);
    this.addSql(`create index "visit_scheduled_at_index" on "visit" ("scheduled_at");`);
    this.addSql(`create index "visit_patient_id_index" on "visit" ("patient_id");`);
    this.addSql(`create index "visit_status_index" on "visit" ("status");`);
    this.addSql(`create index "visit_organization_id_status_scheduled_at_index" on "visit" ("organization_id", "status", "scheduled_at");`);
    this.addSql(`alter table "visit" add constraint "visit_visit_type_check" check ("visit_type" in ('new-patient', 'follow-up', 'telehealth', 'procedure'));`);
    this.addSql(`alter table "visit" add constraint "visit_status_check" check ("status" in ('scheduled', 'completed', 'cancelled'));`);

    this.addSql(`alter table "visit" add constraint "visit_patient_id_foreign" foreign key ("patient_id") references "patient" ("id");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "visit" cascade;`);
    this.addSql(`drop table if exists "patient" cascade;`);
    this.addSql(`drop table if exists "clinic" cascade;`);
  }
}
