import { Migration } from '@mikro-orm/migrations';
import { TENANT_KEYS } from './Migration20261210100000';

// The shop's tenant indexes and tenant-scoped unique keys on tables that
// hold rows, built CONCURRENTLY so carts, orders and payments keep being
// written while they build; that cannot run inside a transaction. Each new
// unique index is in place before the global one it replaces is dropped, so
// a key is never unenforced. A table this connection cannot see yet was
// created in the same uncommitted run and got them in
// Migration20261210100000.
export class Migration20261210100001 extends Migration {
  override name = 'Migration20261210100001';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('"cart"') is not null and to_regclass('"order"') is not null and to_regclass('"payment"') is not null and to_regclass('"order_event_record"') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    for (const key of TENANT_KEYS) {
      await this.execute(`${key.create};`);
      if (key.drop) await this.execute(`${key.drop};`);
    }
  }

  override down(): void {
    // Migration20261210100000's down() restores the global keys and drops the
    // column, which drops every index on it.
  }
}
