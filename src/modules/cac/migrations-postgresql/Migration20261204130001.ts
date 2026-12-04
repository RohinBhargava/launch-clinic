import { Migration } from '@mikro-orm/migrations';

const INDEX = `create index concurrently if not exists "phi_audit_event_occurred_at_index" on "phi_audit_event" ("occurred_at")`;

// The audit trail's retention reads rows by when they happened. Built
// CONCURRENTLY so audit writes keep flowing while it builds; that cannot run
// inside a transaction. A table this connection cannot see yet was created in
// the same uncommitted run, so it is empty, and Migration20261204130000
// already built the index there.
export class Migration20261204130001 extends Migration {
  override name = 'Migration20261204130001';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('phi_audit_event') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(`${INDEX};`);
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "phi_audit_event_occurred_at_index";`
    );
  }
}
