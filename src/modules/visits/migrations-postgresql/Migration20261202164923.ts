import { Migration } from '@mikro-orm/migrations';

// A disclosure names who received the data (recipient). Expand-only: a
// nullable column the release still running ignores.
export class Migration20261202164923 extends Migration {
  override name = 'Migration20261202164923';

  override up(): void | Promise<void> {
    this.addSql(`alter table "phi_audit_event" add "recipient" text null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "phi_audit_event" drop column "recipient";`);
  }
}
