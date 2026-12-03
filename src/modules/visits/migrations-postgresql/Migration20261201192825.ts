import { Migration } from '@mikro-orm/migrations';

const NOT_RECORDED = 'not recorded: added before reminder choices were kept';
const BATCH = 1000;

// Marks the reminder choice of patients added before choices were kept, in
// batches of 1000 rows, each committed on its own (outside one long
// transaction), so the backfill never holds locks on the whole table.
export class Migration20261201192825 extends Migration {
  override name = 'Migration20261201192825';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('patient') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    for (;;) {
      const updated = (await this.execute(
        `update "patient" set "reminders_consent_source" = ?
         where "id" in (
           select "id" from "patient" where "reminders_consent_source" is null
           limit ${BATCH} for update skip locked
         )
         returning "id"`,
        [NOT_RECORDED]
      )) as unknown[];
      if (updated.length < BATCH) break;
    }
  }

  override async down(): Promise<void> {
    for (;;) {
      const updated = (await this.execute(
        `update "patient" set "reminders_consent_source" = null
         where "id" in (
           select "id" from "patient" where "reminders_consent_source" = ?
           limit ${BATCH} for update skip locked
         )
         returning "id"`,
        [NOT_RECORDED]
      )) as unknown[];
      if (updated.length < BATCH) break;
    }
  }
}
