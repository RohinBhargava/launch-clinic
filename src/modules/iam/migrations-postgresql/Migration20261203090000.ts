import { Migration } from '@mikro-orm/migrations';

export class Migration20261203090000 extends Migration {

  override name = 'Migration20261203090000';

  override up(): void | Promise<void> {
    this.addSql(`create table "demo_sandbox" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "status" text not null, "expires_at" timestamptz not null, "ended_at" timestamptz null, "end_reason" text null, "maple_organization_id" text null, "harbor_organization_id" text null, "maple_user_id" text null, "harbor_user_id" text null, "both_user_id" text null, "client_key" text null, "purged_at" timestamptz null, "purge_report" jsonb null, primary key ("id"));`);
    this.addSql(`create index "demo_sandbox_maple_organization_id_index" on "demo_sandbox" ("maple_organization_id");`);
    this.addSql(`create index "demo_sandbox_harbor_organization_id_index" on "demo_sandbox" ("harbor_organization_id");`);
    this.addSql(`create index "demo_sandbox_maple_user_id_index" on "demo_sandbox" ("maple_user_id");`);
    this.addSql(`create index "demo_sandbox_harbor_user_id_index" on "demo_sandbox" ("harbor_user_id");`);
    this.addSql(`create index "demo_sandbox_both_user_id_index" on "demo_sandbox" ("both_user_id");`);
    this.addSql(`create index "demo_sandbox_status_expires_at_index" on "demo_sandbox" ("status", "expires_at");`);
    this.addSql(`create index "demo_sandbox_client_key_created_at_index" on "demo_sandbox" ("client_key", "created_at");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "demo_sandbox" cascade;`);
  }

}
