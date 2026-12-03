import { Migration } from '@mikro-orm/migrations';

// The request id of the request that queued each reminder job.
export class Migration20261201201744 extends Migration {

  override name = 'Migration20261201201744';

  override up(): void | Promise<void> {
    this.addSql(`alter table "reminders_event_record" add "correlation_id" text null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "reminders_event_record" drop column "correlation_id";`);
  }

}
