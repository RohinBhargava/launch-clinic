import { Migration } from '@mikro-orm/migrations';

// The indexes Migration20261201192614 left out because their table is large, built
// CONCURRENTLY so writes to the table are not blocked while they build. That
// cannot run inside a transaction, so this migration runs outside one. A
// table this connection cannot see yet was created by a migration in the same
// uncommitted run, so it is new and Migration20261201192614 already indexed it.
const INDEXES: Array<[name: string, table: string, columns: string[]]> = [
  ['cart_customer_id_status_created_at_index', 'cart', ['customer_id', 'status', 'created_at']],
  ['order_customer_id_created_at_index', 'order', ['customer_id', 'created_at']],
  ['order_created_at_index', 'order', ['created_at']],
  ['order_event_record_order_id_index', 'order_event_record', ['order_id']],
  ['payment_order_id_index', 'payment', ['order_id']],
  ['variant_product_id_index', 'variant', ['product_id']]
];

const columnList = (columns: string[]) =>
  columns.map((column) => `"${column}"`).join(', ');

export class Migration20261201192615 extends Migration {
  override name = 'Migration20261201192615';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    for (const [name, table, columns] of INDEXES) {
      const [visible] = (await this.execute(
        'select to_regclass(?) is not null as "exists"',
        [`"${table}"`]
      )) as Array<{ exists: boolean }>;
      if (!visible?.exists) continue;
      await this.execute(
        `create index concurrently if not exists "${name}" on "${table}" (${columnList(columns)});`
      );
    }
  }

  override down(): void | Promise<void> {
    // Migration20261201192614's down() drops the indexes.
  }
}
