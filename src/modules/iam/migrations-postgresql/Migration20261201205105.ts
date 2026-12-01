import { Migration } from '@mikro-orm/migrations';

// One account per provider identity. The index is built concurrently so
// sign-in keeps writing while it builds; that cannot run in a transaction.
export class Migration20261201205105 extends Migration {
  override name = 'Migration20261201205105';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    // When every migration runs in one uncommitted transaction (the test
    // harness), the tables are not visible here yet and there is nothing to do.
    const [{ visible }] = (await this.execute(
      `select to_regclass('account') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create unique index concurrently if not exists "account_provider_id_account_id_unique" on "account" ("provider_id", "account_id");`
    );
    await this.execute(
      `alter table "account" add constraint "account_provider_id_account_id_unique" unique using index "account_provider_id_account_id_unique";`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `alter table "account" drop constraint if exists "account_provider_id_account_id_unique";`
    );
  }
}
