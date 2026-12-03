import { Migration } from '@mikro-orm/migrations';

// Expand step for clinic-owned assistant messages. The columns are added
// nullable (a catalog-only change that does not rewrite or lock the table for
// long), and nothing is deleted, so the version still running during the
// deploy, which inserts messages without them, keeps working. This release
// always writes both. The contract step, in the next release once no writer
// omits them, deletes rows left without a clinic and makes both columns
// NOT NULL (docs/runbooks/database-migrations.md). Their indexes are built
// concurrently by Migration20261201100001.
export class Migration20261201100000 extends Migration {
  override name = 'Migration20261201100000';

  override up(): void | Promise<void> {
    this.addSql(
      `alter table "assistant_record" add column if not exists "organization_id" uuid null, add column if not exists "user_id" text null;`
    );
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "assistant_record" drop column if exists "user_id", drop column if exists "organization_id";`
    );
  }
}
