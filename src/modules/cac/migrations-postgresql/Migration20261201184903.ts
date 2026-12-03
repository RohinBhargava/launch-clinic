import { Migration } from '@mikro-orm/migrations';

// Expand step for encrypting Patient.mrn. The release still running during
// the deploy reads, writes and looks patients up by the plaintext "mrn"
// column, and relies on its (organization_id, mrn) uniqueness, so both stay;
// this release writes the sealed MRN to "mrn_sealed" and its blind index to
// "mrn_sealed_idx", and keeps "mrn" current too ("mrn" becomes nullable: this
// release fills it on every write, the previous one always does). The
// contract step drops "mrn" and its constraint once no instance of the
// previous release is left (docs/runbooks/database-migrations.md).
export class Migration20261201184903 extends Migration {
  override name = 'Migration20261201184903';

  override up(): void | Promise<void> {
    this.addSql(
      `alter table "patient" add column if not exists "mrn_sealed" text null, add column if not exists "mrn_sealed_idx" text null, alter column "mrn" drop not null;`
    );
    // On a small table the unique constraint is built here, holding the
    // write lock only for a moment; a large table gets it from
    // Migration20261201184905, which builds the index CONCURRENTLY first.
    this.addSql(`do $$ begin
  if (select count(*) from (select 1 from "patient" limit 10000) as sample) < 10000 then
    alter table "patient" add constraint "patient_organization_id_mrn_sealed_idx_unique" unique ("organization_id", "mrn_sealed_idx");
  end if;
end $$;`);
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "patient" drop constraint if exists "patient_organization_id_mrn_sealed_idx_unique";`
    );
    this.addSql(
      `alter table "patient" alter column "mrn" set not null, drop column if exists "mrn_sealed_idx", drop column if exists "mrn_sealed";`
    );
  }
}
