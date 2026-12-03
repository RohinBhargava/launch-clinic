import { Migration } from '@mikro-orm/migrations';

const INDEXES = [
  `create index concurrently if not exists "demo_sandbox_created_at_index" on "demo_sandbox" ("created_at")`,
  `create index concurrently if not exists "demo_sandbox_status_created_at_index" on "demo_sandbox" ("status", "created_at")`,
  `create index concurrently if not exists "demo_sandbox_status_ended_at_index" on "demo_sandbox" ("status", "ended_at")`
];

// Indexes for the demo sandbox limits and sweep: every sandbox started in the
// last hour, live or creating sandboxes oldest first, ended ones in the order
// they ended. Built
// CONCURRENTLY so sandboxes keep starting while they build; that cannot run
// inside a transaction. When every migration runs in one uncommitted
// transaction (the test harness) the table is not visible yet and is empty:
// the same indexes are built there without CONCURRENTLY.
export class Migration20261203140000 extends Migration {
  override name = 'Migration20261203140000';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('demo_sandbox') is not null as visible`
    )) as Array<{ visible: boolean }>;
    for (const sql of INDEXES) {
      if (visible) await this.execute(`${sql};`);
      else this.addSql(`${sql.replace(' concurrently', '')};`);
    }
  }

  override async down(): Promise<void> {
    for (const name of [
      'demo_sandbox_status_ended_at_index',
      'demo_sandbox_status_created_at_index',
      'demo_sandbox_created_at_index'
    ]) {
      await this.execute(`drop index concurrently if exists "${name}";`);
    }
  }
}
