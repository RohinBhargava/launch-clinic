import { Migration } from '@mikro-orm/migrations';

// Account closure: a closed account is stamped `deleted_at` and deleted by the
// scheduled retention run 30 days later (User and TwoFactor retention
// policies). Both columns are nullable and default to null, so every existing
// account stays open and the previous release keeps working unchanged.
export class Migration20261204130000 extends Migration {
  override name = 'Migration20261204130000';

  override async up(): Promise<void> {
    this.addSql(
      `alter table "user" add column if not exists "deleted_at" timestamptz null;`
    );
    this.addSql(
      `alter table "two_factor" add column if not exists "deleted_at" timestamptz null;`
    );
    // Deleting a user takes its second factor with it, whichever of the two
    // retention policies runs first.
    this.addSql(
      `alter table "two_factor" drop constraint if exists "two_factor_user_id_foreign";`
    );
    this.addSql(
      `alter table "two_factor" add constraint "two_factor_user_id_foreign" foreign key ("user_id") references "user" ("id") on delete cascade;`
    );
  }

  override async down(): Promise<void> {
    this.addSql(
      `alter table "two_factor" drop constraint if exists "two_factor_user_id_foreign";`
    );
    this.addSql(
      `alter table "two_factor" add constraint "two_factor_user_id_foreign" foreign key ("user_id") references "user" ("id");`
    );
    this.addSql(`alter table "two_factor" drop column if exists "deleted_at";`);
    this.addSql(`alter table "user" drop column if exists "deleted_at";`);
  }
}
