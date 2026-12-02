import { Migration } from '@mikro-orm/migrations';

// The unique email index on a user table too large to lock while it builds
// (Migration20261201191218 builds it in place on small tables): built
// CONCURRENTLY, outside a transaction, then attached as the constraint.
export class Migration20261202190000 extends Migration {
  override name = 'Migration20261202190000';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    // When every migration runs in one uncommitted transaction (the test
    // harness), the table is not visible here yet and there is nothing to do.
    const [{ visible }] = (await this.execute(
      `select to_regclass('"user"') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create unique index concurrently if not exists "user_email_sealed_idx_unique" on "user" ("email_sealed_idx");`
    );
    await this.execute(
      `do $$ begin if not exists (select 1 from pg_constraint where conname = 'user_email_sealed_idx_unique') then alter table "user" add constraint "user_email_sealed_idx_unique" unique using index "user_email_sealed_idx_unique"; end if; end $$;`
    );
  }

  override async down(): Promise<void> {
    // The constraint belongs to Migration20261201191218; nothing to undo here.
  }
}
