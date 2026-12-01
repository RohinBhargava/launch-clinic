import { Migration } from '@mikro-orm/migrations';

export class Migration20261201192613 extends Migration {
  override name = 'Migration20261201192613';

  override up(): void | Promise<void> {
    this.addSql(`alter table "payment" add "idempotency_key" text null;`);
    this.addSql(
      `alter table "payment" add constraint "payment_idempotency_key_unique" unique ("idempotency_key");`
    );
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "payment" drop constraint "payment_idempotency_key_unique";`
    );
    this.addSql(`alter table "payment" drop column "idempotency_key";`);
  }
}
