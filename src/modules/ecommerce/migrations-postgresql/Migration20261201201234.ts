import { Migration } from '@mikro-orm/migrations';

// At most one open cart per customer. Customers who already have more than
// one open cart keep their newest; the older ones are marked 'superseded'
// (a status nothing reads as open), one customer's duplicates at a time.
// The unique index is then built CONCURRENTLY so cart writes are not
// blocked, which cannot run inside a transaction.
export class Migration20261201201234 extends Migration {
  override name = 'Migration20261201201234';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    // Older open carts are found and superseded a bounded page at a time,
    // each page committed on its own.
    const batchSize = 500;
    for (;;) {
      const stale = (await this.execute(
        `select "id" from (
           select "id", row_number() over (
             partition by "customer_id" order by "created_at" desc, "id" desc
           ) as rank
           from "cart"
           where "status" = 'open' and "customer_id" is not null
         ) ranked
         where rank > 1
         limit ?`,
        [batchSize]
      )) as Array<{ id: string }>;
      if (stale.length === 0) break;
      await this.execute(
        `update "cart" set "status" = 'superseded', "updated_at" = now() where "id" in (?)`,
        [stale.map((row) => row.id)]
      );
    }
    await this.execute(
      `create unique index concurrently if not exists "cart_customer_id_open_unique" on "cart" ("customer_id") where "status" = 'open' and "customer_id" is not null;`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "cart_customer_id_open_unique";`
    );
  }
}
