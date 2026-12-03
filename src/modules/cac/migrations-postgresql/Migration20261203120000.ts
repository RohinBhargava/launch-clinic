import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  collectFallbackTenantIds,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';

const BATCH = 500;
// [table, plaintext column, sealed column, copy expression, required]
const LEGACY: Array<[string, string, string, string, boolean]> = [
  ['patient', 'mrn', 'mrn_sealed', '"mrn"', true],
  ['diagnosis', 'icd10_code', 'icd10_code_sealed', '"icd10_code"', true],
  ['charge', 'procedure_code', 'procedure_code_sealed', '"procedure_code"', true],
  ['denial', 'message', 'message_sealed', '"message"', true],
  ['denial', 'code', 'code_sealed', '"code"', false],
  [
    'encounter',
    'visit_date',
    'visit_date_sealed',
    `to_char("visit_date" at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')`,
    true
  ]
];

// Contract step for the encrypted coding columns (expanded by
// Migration20261201184903/184904, 193316 and 214402/214403;
// docs/runbooks/database-migrations.md, "Encrypted columns: run after the new
// release is fully rolled out"). Ship it only once no instance runs the
// release before the expand step: the demo runs the expand release (0.1.7)
// everywhere. The Day 19 managed instances run an older template that has
// neither step; their own upgrade applies both in order.
//
// 1. Values still only in a plaintext column (written by the older release
//    during the rollout) are copied to the sealed column in batches and
//    sealed under their organization's key, with the MRN blind index.
// 2. The plaintext columns and the old (organization_id, mrn) constraint are
//    dropped, and the required sealed columns become NOT NULL.
//
// down() restores the columns' shape; it cannot put plaintext back, so the
// release before the expand step must not be redeployed after this runs.
export class Migration20261203120000 extends Migration {
  override name = 'Migration20261203120000';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
    for (const [table, column, sealed, copy] of LEGACY) {
      const present = (await execute(
        `select 1 from information_schema.columns where table_name = ? and column_name = ?`,
        [table, column]
      )) as unknown[];
      if (!present.length) continue;
      for (;;) {
        const copied = (await execute(
          `update "${table}" set "${sealed}" = ${copy}
            where "id" in (select "id" from "${table}"
                            where "${sealed}" is null and "${column}" is not null
                            order by "id" limit ?)
            returning "id"`,
          [BATCH]
        )) as unknown[];
        if (copied.length < BATCH) break;
      }
    }
    const reports = await reencryptEncryptedColumns({
      em: this.getEntityManager(),
      execute,
      encryptor: FieldEncryptor.fromEnv(),
      fallbackTenantIds: await collectFallbackTenantIds(execute),
      log: (message) => this.config.getLogger().log('migrator', message)
    });
    const totals = rotationTotals(reports);
    if (totals.unreadable > 0) {
      throw new Error(
        `${totals.unreadable} value(s) could not be opened with any key in the ring; see the log for row ids`
      );
    }
    await execute(
      `alter table "patient" drop constraint if exists "patient_organization_id_mrn_unique";`
    );
    for (const [table, column, sealed, , required] of LEGACY) {
      await execute(
        `alter table "${table}" drop column if exists "${column}"${required ? `, alter column "${sealed}" set not null` : ''};`
      );
    }
  }

  override async down(): Promise<void> {
    for (const [table, column, sealed, , required] of LEGACY) {
      const type = column === 'visit_date' ? 'timestamptz' : 'text';
      await this.execute(
        `alter table "${table}" add column if not exists "${column}" ${type} null${required ? `, alter column "${sealed}" drop not null` : ''};`
      );
    }
    await this.execute(
      `alter table "patient" add constraint "patient_organization_id_mrn_unique" unique ("organization_id", "mrn");`
    );
  }
}
