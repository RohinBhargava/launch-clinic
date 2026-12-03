import { Migration } from '@mikro-orm/migrations';

// The (created_at, id) index the catalog pages variants by, built
// CONCURRENTLY so writes to variants continue while it builds; that cannot
// run inside a transaction. When every migration runs in one uncommitted
// transaction (the test harness) the table is not visible yet and there is
// nothing to do.
export class Migration20261202191222 extends Migration {
  override name = 'Migration20261202191222';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('variant') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create index concurrently if not exists "variant_created_at_id_index" on "variant" ("created_at", "id");`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "variant_created_at_id_index";`
    );
  }
}
