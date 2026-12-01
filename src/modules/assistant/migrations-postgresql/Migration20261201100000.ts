import { Migration } from '@mikro-orm/migrations';

// Assistant messages become clinic-owned health information: every row carries
// the clinic (organization_id) and the author, and the message is stored
// encrypted. Rows written before this change have no clinic to belong to and
// hold the message in plaintext, so they are removed rather than kept unowned.
export class Migration20261201100000 extends Migration {
  override name = 'Migration20261201100000';

  override up(): void | Promise<void> {
    this.addSql(`delete from "assistant_record";`);
    this.addSql(
      `alter table "assistant_record" add column "organization_id" uuid not null, add column "user_id" text not null;`
    );
    this.addSql(
      `create index "assistant_record_organization_id_index" on "assistant_record" ("organization_id");`
    );
    this.addSql(
      `create index "assistant_record_user_id_index" on "assistant_record" ("user_id");`
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop index if exists "assistant_record_user_id_index";`);
    this.addSql(
      `drop index if exists "assistant_record_organization_id_index";`
    );
    this.addSql(
      `alter table "assistant_record" drop column "user_id", drop column "organization_id";`
    );
  }
}
