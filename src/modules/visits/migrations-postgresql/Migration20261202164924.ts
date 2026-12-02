import { Migration } from '@mikro-orm/migrations';

// Builds the (organization_id, occurred_at) audit index concurrently, so the
// audit table keeps taking writes while it builds; that cannot run in a
// transaction.
export class Migration20261202164924 extends Migration {
  override name = 'Migration20261202164924';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('phi_audit_event') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create index concurrently if not exists "phi_audit_event_organization_id_occurred_at_index" on "phi_audit_event" ("organization_id", "occurred_at")`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "phi_audit_event_organization_id_occurred_at_index"`
    );
  }
}
