import { Migration } from '@mikro-orm/migrations';

const INDEXES = [
  `create index concurrently if not exists "patient_organization_id_created_at_id_index" on "patient" ("organization_id", "created_at", "id")`,
  `create index concurrently if not exists "visit_organization_id_scheduled_at_id_index" on "visit" ("organization_id", "scheduled_at", "id")`,
  `create index concurrently if not exists "visit_patient_id_scheduled_at_index" on "visit" ("patient_id", "scheduled_at")`,
  `create index concurrently if not exists "visit_summary_job_organization_id_status_updated_at_id_index" on "visit_summary_job" ("organization_id", "status", "updated_at", "id")`,
  `create index concurrently if not exists "visit_summary_job_status_updated_at_index" on "visit_summary_job" ("status", "updated_at")`
];

// The indexes Migration20261203210000 leaves out because a table is large,
// built CONCURRENTLY so writes continue while they build; that cannot run
// inside a transaction. A table this connection cannot see yet was created in
// the same uncommitted run, so it is new and already has them.
export class Migration20261203210001 extends Migration {
  override name = 'Migration20261203210001';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('"patient"') is not null and to_regclass('"visit"') is not null and to_regclass('"visit_summary_job"') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    for (const sql of INDEXES) await this.execute(`${sql};`);
  }

  override down(): void | Promise<void> {
    // Migration20261203210000's down() drops them.
  }
}
