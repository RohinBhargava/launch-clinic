import { Migration } from '@mikro-orm/migrations';

const INDEXES = [
  `create index concurrently if not exists "denial_organization_id_created_at_id_index" on "denial" ("organization_id", "created_at", "id")`,
  `create index concurrently if not exists "denial_organization_id_worklist_status_created_at_id_index" on "denial" ("organization_id", "worklist_status", "created_at", "id")`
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
      `select to_regclass('"denial"') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    for (const sql of INDEXES) await this.execute(`${sql};`);
  }

  override down(): void | Promise<void> {
    // Migration20261203210000's down() drops them.
  }
}
