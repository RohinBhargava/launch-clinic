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
    const duplicated = (await this.execute(
      `select "customer_id" from "cart" where "status" = 'open' and "customer_id" is not null group by "customer_id" having count(*) > 1`
    )) as Array<{ customer_id: string }>;
    for (const { customer_id } of duplicated) {
      await this.execute(
        `update "cart" set "status" = 'superseded', "updated_at" = now()
          where "status" = 'open' and "customer_id" = ?
            and "id" <> (select "id" from "cart" where "status" = 'open' and "customer_id" = ? order by "created_at" desc, "id" desc limit 1)`,
        [customer_id, customer_id]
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
