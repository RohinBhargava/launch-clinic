import { Migration } from '@mikro-orm/migrations';

// payment.idempotency_key and its uniqueness. The unique index is built
// CONCURRENTLY (so payments keep being written while it builds) and then
// attached as the constraint; CONCURRENTLY cannot run inside a transaction.
// When every migration runs in one uncommitted transaction (the test
// harness) the table is not visible yet: the column and a plain constraint
// are added instead, on an empty table.
export class Migration20261201192613 extends Migration {
  override name = 'Migration20261201192613';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('payment') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) {
      this.addSql(`alter table "payment" add "idempotency_key" text null;`);
      this.addSql(
        `alter table "payment" add constraint "payment_idempotency_key_unique" unique ("idempotency_key");`
      );
      return;
    }
    await this.execute(
      `alter table "payment" add column if not exists "idempotency_key" text null;`
    );
    await this.execute(
      `create unique index concurrently if not exists "payment_idempotency_key_unique" on "payment" ("idempotency_key");`
    );
    const [{ count }] = (await this.execute(
      `select count(*)::int as "count" from pg_constraint where conname = 'payment_idempotency_key_unique'`
    )) as Array<{ count: number }>;
    if (!count) {
      await this.execute(
        `alter table "payment" add constraint "payment_idempotency_key_unique" unique using index "payment_idempotency_key_unique";`
      );
    }
  }

  override async down(): Promise<void> {
    await this.execute(
      `alter table "payment" drop constraint if exists "payment_idempotency_key_unique";`
    );
    await this.execute(
      `alter table "payment" drop column if exists "idempotency_key";`
    );
  }
}
