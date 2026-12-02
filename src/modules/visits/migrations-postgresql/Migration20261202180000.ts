import { Migration } from '@mikro-orm/migrations';

// The summary worker takes the oldest due jobs first (status, created_at);
// built concurrently so the queue keeps taking writes while it builds.
export class Migration20261202180000 extends Migration {
  override name = 'Migration20261202180000';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('visit_summary_job') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create index concurrently if not exists "visit_summary_job_status_created_at_index" on "visit_summary_job" ("status", "created_at")`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "visit_summary_job_status_created_at_index"`
    );
  }
}
