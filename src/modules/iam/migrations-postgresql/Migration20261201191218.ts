import { Migration } from '@mikro-orm/migrations';

export class Migration20261201191218 extends Migration {

  override name = 'Migration20261201191218';

  override up(): void | Promise<void> {
    this.addSql(`alter table "invitation" add "email_idx" text null;`);

    this.addSql(`alter table "user" drop constraint "user_email_unique";`);
    this.addSql(`alter table "user" add "email_idx" text null;`);
    // On a small table the unique constraint is built here, holding the
    // write lock only for a moment; a large table gets it from
    // Migration20261202190000, which builds the index CONCURRENTLY first.
    this.addSql(`do $$ begin
  if (select count(*) from (select 1 from "user" limit 10000) as sample) < 10000 then
    alter table "user" add constraint "user_email_idx_unique" unique ("email_idx");
  end if;
end $$;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "invitation" drop column "email_idx";`);

    this.addSql(`alter table "user" drop constraint if exists "user_email_idx_unique";`);
    this.addSql(`alter table "user" drop column "email_idx";`);
    this.addSql(`alter table "user" add constraint "user_email_unique" unique ("email");`);
  }

}
