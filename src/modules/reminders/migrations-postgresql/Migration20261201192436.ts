import { Migration } from '@mikro-orm/migrations';

export class Migration20261201192436 extends Migration {

  override name = 'Migration20261201192436';

  override up(): void | Promise<void> {
    this.addSql(`alter table "reminders_event_record" add "resend" boolean not null default false, add "email_sent_at" timestamptz null, add "sms_sent_at" timestamptz null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "reminders_event_record" drop column "resend", drop column "email_sent_at", drop column "sms_sent_at";`);
  }

}
