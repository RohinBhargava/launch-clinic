import { Migration } from '@mikro-orm/migrations';

export class Migration20261201185136 extends Migration {

  override name = 'Migration20261201185136';

  override up(): void | Promise<void> {
    this.addSql(`create table "two_factor" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "encryption_policy" text null, "user_id" uuid not null, "secret" text not null, "backup_codes" text not null, "verified" boolean null default true, "failed_verification_count" int null default 0, "locked_until" timestamptz null, primary key ("id"));`);
    this.addSql(`create index "two_factor_user_id_index" on "two_factor" ("user_id");`);

    this.addSql(`alter table "user" add "two_factor_enabled" boolean null default false;`);

    this.addSql(`alter table "session" add constraint "session_token_unique" unique ("token");`);

    this.addSql(`alter table "two_factor" add constraint "two_factor_user_id_foreign" foreign key ("user_id") references "user" ("id");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "two_factor" cascade;`);

    this.addSql(`alter table "session" drop constraint "session_token_unique";`);

    this.addSql(`alter table "user" drop column "two_factor_enabled";`);
  }

}
