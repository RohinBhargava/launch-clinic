import { Migration } from '@mikro-orm/migrations';

// Reminder choices per patient. Patients added before this change keep email
// reminders (appointment logistics they already received) and stop getting
// text messages until they opt in; Migration20261201192825 marks their choice
// as not recorded.
export class Migration20261201192824 extends Migration {
  override name = 'Migration20261201192824';

  override up(): void | Promise<void> {
    this.addSql(
      `alter table "patient" add "email_reminders" boolean not null default false, add "sms_reminders" boolean not null default false, add "reminders_consent_at" timestamptz null, add "reminders_consent_source" text null;`
    );
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "patient" drop column "email_reminders", drop column "sms_reminders", drop column "reminders_consent_at", drop column "reminders_consent_source";`
    );
  }
}
