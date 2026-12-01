import { Migration } from '@mikro-orm/migrations';

// The indexes for assistant_record's clinic and author columns, built
// concurrently so writes are not blocked while they build; that cannot run in
// a transaction.
export class Migration20261201100001 extends Migration {
  override name = 'Migration20261201100001';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    // When every migration runs in one uncommitted transaction (the test
    // harness), the table is not visible here yet and there is nothing to do.
    const [{ visible }] = (await this.execute(
      `select to_regclass('assistant_record') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create index concurrently if not exists "assistant_record_organization_id_index" on "assistant_record" ("organization_id");`
    );
    await this.execute(
      `create index concurrently if not exists "assistant_record_user_id_index" on "assistant_record" ("user_id");`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "assistant_record_user_id_index";`
    );
    await this.execute(
      `drop index concurrently if exists "assistant_record_organization_id_index";`
    );
  }
}
