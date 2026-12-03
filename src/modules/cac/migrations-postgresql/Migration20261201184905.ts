import { Migration } from '@mikro-orm/migrations';

// The (organization_id, mrn_sealed_idx) unique constraint Migration20261201184903
// left out because the patient table is large: the index is built
// CONCURRENTLY, so writes are not blocked while it builds, and then attached
// as the constraint. That cannot run inside a transaction. A table this
// connection cannot see yet was created in the same uncommitted run, so it is
// new and already has the constraint.
export class Migration20261201184905 extends Migration {
  override name = 'Migration20261201184905';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [state] = (await this.execute(
      `select to_regclass('"patient"') is not null as "visible",
              exists (select 1 from pg_constraint where conname = 'patient_organization_id_mrn_sealed_idx_unique') as "constrained"`
    )) as Array<{ visible: boolean; constrained: boolean }>;
    if (!state?.visible || state.constrained) return;
    await this.execute(
      `create unique index concurrently if not exists "patient_organization_id_mrn_sealed_idx_unique" on "patient" ("organization_id", "mrn_sealed_idx");`
    );
    await this.execute(
      `alter table "patient" add constraint "patient_organization_id_mrn_sealed_idx_unique" unique using index "patient_organization_id_mrn_sealed_idx_unique";`
    );
  }

  override down(): void | Promise<void> {
    // Migration20261201184903's down() drops the constraint.
  }
}
