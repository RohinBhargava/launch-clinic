import { Migration } from '@mikro-orm/migrations';

// Indexes for filtered and joined columns. On a table with fewer than
// SMALL_TABLE_ROWS rows the index is built here, in the migration's
// transaction, which holds the table's write lock only for a moment. Larger
// tables are left to Migration20261201193318, which builds them CONCURRENTLY.
const SMALL_TABLE_ROWS = 10_000;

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

export class Migration20261201193317 extends Migration {
  override name = 'Migration20261201193317';

  override up(): void | Promise<void> {
    for (const [name, table, columns] of INDEXES) {
      this.addSql(`do $$ begin
  if (select count(*) from (select 1 from "${table}" limit ${SMALL_TABLE_ROWS}) as sample) < ${SMALL_TABLE_ROWS} then
    create index if not exists "${name}" on "${table}" (${columnList(columns)});
  end if;
end $$;`);
    }
  }

  override down(): void | Promise<void> {
    for (const [name] of [...INDEXES].reverse()) {
      this.addSql(`drop index if exists "${name}";`);
    }
  }
}
