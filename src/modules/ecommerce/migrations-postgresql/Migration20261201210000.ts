import { Migration } from '@mikro-orm/migrations';

// Builds, without blocking writes to tables that already hold rows:
// - the unique constraint on order.idempotency_key (an index built
//   CONCURRENTLY, then attached as the constraint), and
// - the (created_at, id) index the catalog pages products by.
// CONCURRENTLY cannot run inside a transaction, so this migration runs
// outside one. Databases that already have the constraint (it used to be
// created by Migration20261201185104) are left as they are.
export class Migration20261201210000 extends Migration {
  override name = 'Migration20261201210000';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [constraint] = (await this.execute(
      `select count(*)::int as "count" from pg_constraint where conname = 'order_idempotency_key_unique'`
    )) as Array<{ count: number }>;
    if (!constraint?.count) {
      await this.execute(
        `create unique index concurrently if not exists "order_idempotency_key_unique" on "order" ("idempotency_key");`
      );
      await this.execute(
        `alter table "order" add constraint "order_idempotency_key_unique" unique using index "order_idempotency_key_unique";`
      );
    }
    await this.execute(
      `create index concurrently if not exists "product_created_at_id_index" on "product" ("created_at", "id");`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "product_created_at_id_index";`
    );
    await this.execute(
      `alter table "order" drop constraint if exists "order_idempotency_key_unique";`
    );
  }
}
