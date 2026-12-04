import { Migration } from '@mikro-orm/migrations';

// A trigram GIN index on product.title, so the catalog's case-insensitive
// title search (ILIKE '%term%') uses an index instead of scanning every
// product. Built CONCURRENTLY so writes to products continue while it
// builds; that cannot run inside a transaction. When every migration runs in
// one uncommitted transaction (the test harness) the table is not visible
// yet and there is nothing to do.
export class Migration20261204120000 extends Migration {
  override name = 'Migration20261204120000';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    await this.execute(`create extension if not exists pg_trgm;`);
    const [{ visible }] = (await this.execute(
      `select to_regclass('product') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create index concurrently if not exists "product_title_trgm_index" on "product" using gin ("title" gin_trgm_ops);`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "product_title_trgm_index";`
    );
  }
}
