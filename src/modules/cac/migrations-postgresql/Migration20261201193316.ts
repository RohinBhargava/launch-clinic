import { Migration } from '@mikro-orm/migrations';
import {
  FieldEncryptor,
  collectFallbackTenantIds,
  reencryptEncryptedColumns,
  rotationTotals
} from '@forklaunch/core/persistence';

// Diagnosis codes, procedure codes and the denial text built from them are
// now health information (phi). This seals every existing plaintext value
// under its organization's key. The sweep is idempotent.
export class Migration20261201193316 extends Migration {
  override name = 'Migration20261201193316';

  override async up(): Promise<void> {
    const execute = (sql: string, params?: unknown[]) =>
      this.execute(sql, params);
    const reports = await reencryptEncryptedColumns({
      em: this.getEntityManager(),
      execute,
      encryptor: FieldEncryptor.fromEnv(),
      fallbackTenantIds: await collectFallbackTenantIds(execute),
      log: (message) => console.info(message)
    });
    const totals = rotationTotals(reports);
    if (totals.unreadable > 0) {
      throw new Error(
        `${totals.unreadable} value(s) could not be opened with any key in the ring; see the log for row ids`
      );
    }
  }

  override async down(): Promise<void> {
    // Back to plaintext codes and messages, so the previous release reads them.
    const encryptor = FieldEncryptor.fromEnv();
    const columns: Array<[table: string, column: string]> = [
      ['diagnosis', 'icd10_code'],
      ['charge', 'procedure_code'],
      ['denial', 'message'],
      ['denial', 'code']
    ];
    for (const [table, column] of columns) {
      const rows = (await this.execute(
        `select "id", "organization_id", "${column}" as value from "${table}" where "${column}" like 'v_:%'`
      )) as Array<{ id: string; organization_id: string; value: string }>;
      for (const row of rows) {
        const opened = encryptor.open(row.value, row.organization_id);
        await this.execute(
          `update "${table}" set "${column}" = ? where "id" = ?`,
          [opened.plaintext, row.id]
        );
      }
    }
  }
}
