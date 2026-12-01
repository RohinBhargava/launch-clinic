import { Migration } from '@mikro-orm/migrations';

// Tenant and worklist indexes. Migration20261201201136 builds them inside its
// transaction on tables with fewer than 10,000 rows; on larger tables they
// are built here, CONCURRENTLY, so writes are not blocked while they build,
// which cannot run inside a transaction. A table this connection cannot see
// yet was created in the same uncommitted run, so it is new and already
// indexed by Migration20261201201136.
const INDEXES: Array<[name: string, table: string, columns: string]> = [
  ['insurance_organization_id_index', 'insurance', '"organization_id"'],
  ['encounter_organization_id_index', 'encounter', '"organization_id"'],
  ['diagnosis_organization_id_index', 'diagnosis', '"organization_id"'],
  ['charge_organization_id_index', 'charge', '"organization_id"'],
  ['claim_organization_id_index', 'claim', '"organization_id"'],
  ['claim_organization_id_status_index', 'claim', '"organization_id", "status"'],
  ['denial_organization_id_worklist_status_created_at_index', 'denial', '"organization_id", "worklist_status", "created_at"'],
  ['remittance_organization_id_index', 'remittance', '"organization_id"']
];

export class Migration20261201201137 extends Migration {
  override name = 'Migration20261201201137';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    for (const [name, table, columns] of INDEXES) {
      const [visible] = (await this.execute(
        'select to_regclass(?) is not null as "exists"',
        [`"${table}"`]
      )) as Array<{ exists: boolean }>;
      if (!visible?.exists) continue;
      await this.execute(
        `create index concurrently if not exists "${name}" on "${table}" (${columns});`
      );
    }
  }

  override down(): void | Promise<void> {
    // Migration20261201201136's down() drops the indexes.
  }
}
