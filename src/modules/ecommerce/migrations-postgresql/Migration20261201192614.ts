import { Migration } from '@mikro-orm/migrations';

// Indexes for filtered and joined columns. On a table with fewer than
// SMALL_TABLE_ROWS rows the index is built here, in the migration's
// transaction, which holds the table's write lock only for a moment. Larger
// tables are left to Migration20261201192615, which builds them CONCURRENTLY.
const SMALL_TABLE_ROWS = 10_000;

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

export class Migration20261201192614 extends Migration {
  override name = 'Migration20261201192614';

  override up(): void | Promise<void> {
    for (const [name, table, columns] of INDEXES) {
      this.addSql(`do $$ begin
  if (select count(*) from (select 1 from "${table}" limit ${SMALL_TABLE_ROWS}) as sample) < ${SMALL_TABLE_ROWS} then
    create index if not exists "${name}" on "${table}" (${columnList(columns)});
  end if;
end $$;`);
    }
  }

  override down(): void | Promise<void> {
    for (const [name] of [...INDEXES].reverse()) {
      this.addSql(`drop index if exists "${name}";`);
    }
  }
}
