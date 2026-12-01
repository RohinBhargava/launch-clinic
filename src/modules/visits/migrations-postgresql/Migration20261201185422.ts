import { Migration } from '@mikro-orm/migrations';

// Indexes on tables that already hold data are built CONCURRENTLY, so the
// build does not block writes to visits and patients while it runs. Postgres
// refuses CONCURRENTLY inside a transaction, so this migration runs outside
// one; each statement is idempotent if a run is interrupted and repeated.
//
// A database created from scratch gets these indexes with its tables
// (Migration20261128205101). When every migration runs in one uncommitted
// transaction, the tables are not visible to this one yet, and there is
// nothing to do.
export class Migration20261201185422 extends Migration {
  override name = 'Migration20261201185422';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('visit') is not null and to_regclass('patient') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create index concurrently if not exists "patient_organization_id_created_at_index" on "patient" ("organization_id", "created_at");`
    );
    await this.execute(
      `create index concurrently if not exists "visit_patient_id_index" on "visit" ("patient_id");`
    );
    await this.execute(
      `create index concurrently if not exists "visit_status_index" on "visit" ("status");`
    );
    await this.execute(
      `create index concurrently if not exists "visit_organization_id_status_scheduled_at_index" on "visit" ("organization_id", "status", "scheduled_at");`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "visit_organization_id_status_scheduled_at_index";`
    );
    await this.execute(`drop index concurrently if exists "visit_status_index";`);
    await this.execute(`drop index concurrently if exists "visit_patient_id_index";`);
    await this.execute(
      `drop index concurrently if exists "patient_organization_id_created_at_index";`
    );
  }
}
