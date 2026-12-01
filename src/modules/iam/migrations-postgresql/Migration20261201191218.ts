import { Migration } from '@mikro-orm/migrations';

export class Migration20261201191218 extends Migration {

  override name = 'Migration20261201191218';

  override up(): void | Promise<void> {
    this.addSql(`alter table "invitation" add "email_idx" text null;`);

    this.addSql(`alter table "user" drop constraint "user_email_unique";`);
    this.addSql(`alter table "user" add "email_idx" text null;`);
    this.addSql(`alter table "user" add constraint "user_email_idx_unique" unique ("email_idx");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "invitation" drop column "email_idx";`);

    this.addSql(`alter table "user" drop constraint "user_email_idx_unique";`);
    this.addSql(`alter table "user" drop column "email_idx";`);
    this.addSql(`alter table "user" add constraint "user_email_unique" unique ("email");`);
  }

}
