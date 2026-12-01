import { Migration } from '@mikro-orm/migrations';

// The indexes Migration20261201193317 left out because their table is large, built
// CONCURRENTLY so writes to the table are not blocked while they build. That
// cannot run inside a transaction, so this migration runs outside one. A
// table this connection cannot see yet was created by a migration in the same
// uncommitted run, so it is new and Migration20261201193317 already indexed it.
const INDEXES: Array<[name: string, table: string, columns: string[]]> = [
  ['insurance_patient_id_index', 'insurance', ['patient_id']],
  ['encounter_patient_id_index', 'encounter', ['patient_id']],
  ['diagnosis_encounter_id_index', 'diagnosis', ['encounter_id']],
  ['charge_encounter_id_index', 'charge', ['encounter_id']],
  ['claim_patient_id_index', 'claim', ['patient_id']],
  ['claim_payer_id_index', 'claim', ['payer_id']],
  ['denial_claim_id_index', 'denial', ['claim_id']],
  ['remittance_claim_id_index', 'remittance', ['claim_id']]
];

const columnList = (columns: string[]) =>
  columns.map((column) => `"${column}"`).join(', ');

export class Migration20261201193318 extends Migration {
  override name = 'Migration20261201193318';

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
        `create index concurrently if not exists "${name}" on "${table}" (${columnList(columns)});`
      );
    }
  }

  override down(): void | Promise<void> {
    // Migration20261201193317's down() drops the indexes.
  }
}
