import { Migration } from '@mikro-orm/migrations';

const NOT_RECORDED = 'not recorded: added before reminder choices were kept';
const BATCH = 1000;

// Reminders are sent only with a recorded choice. Patients registered before
// choices were kept have no consent time, so their reminders are switched off
// until a choice is recorded (with its time and source); new rows default off.
// Updated in batches of 1,000 rows.
export class Migration20261202161106 extends Migration {
  override name = 'Migration20261202161106';

  override async up(): Promise<void> {
    await this.execute(`alter table "patient" alter column "email_reminders" set default false`);
    for (;;) {
      const updated = (await this.execute(
        `update "patient" set "email_reminders" = false, "sms_reminders" = false
          where "id" in (
            select "id" from "patient"
             where "reminders_consent_at" is null
               and ("email_reminders" or "sms_reminders")
             limit ${BATCH} for update skip locked
          )
          returning "id"`
      )) as unknown[];
      if (updated.length < BATCH) break;
    }
  }

  override async down(): Promise<void> {
    for (;;) {
      const updated = (await this.execute(
        `update "patient" set "email_reminders" = true
          where "id" in (
            select "id" from "patient"
             where "reminders_consent_at" is null
               and "reminders_consent_source" = ?
               and not "email_reminders"
             limit ${BATCH} for update skip locked
          )
          returning "id"`,
        [NOT_RECORDED]
      )) as unknown[];
      if (updated.length < BATCH) break;
    }
    await this.execute(`alter table "patient" alter column "email_reminders" set default true`);
  }
}
