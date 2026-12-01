import { Migration } from '@mikro-orm/migrations';

export class Migration20261201192159 extends Migration {

  override name = 'Migration20261201192159';

  // Indexes on tables that already hold rows are built concurrently so sign-in
  // keeps writing sessions while they build; that cannot run in a transaction.
  override isTransactional(): boolean {
    return false;
  }

  override up(): void | Promise<void> {
    this.addSql(`create index concurrently if not exists "invitation_organization_id_index" on "invitation" ("organization_id");`);

    this.addSql(`create index concurrently if not exists "member_organization_id_index" on "member" ("organization_id");`);
    this.addSql(`create index concurrently if not exists "member_user_id_index" on "member" ("user_id");`);

    this.addSql(`create index concurrently if not exists "organization_role_organization_id_index" on "organization_role" ("organization_id");`);

    this.addSql(`create index concurrently if not exists "team_organization_id_index" on "team" ("organization_id");`);

    this.addSql(`create index concurrently if not exists "team_member_team_id_index" on "team_member" ("team_id");`);
    this.addSql(`create index concurrently if not exists "team_member_user_id_index" on "team_member" ("user_id");`);

    this.addSql(`create index concurrently if not exists "session_user_id_index" on "session" ("user_id");`);

    this.addSql(`create index concurrently if not exists "account_user_id_index" on "account" ("user_id");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop index concurrently if exists "account_user_id_index";`);

    this.addSql(`drop index concurrently if exists "invitation_organization_id_index";`);

    this.addSql(`drop index concurrently if exists "member_organization_id_index";`);
    this.addSql(`drop index concurrently if exists "member_user_id_index";`);

    this.addSql(`drop index concurrently if exists "organization_role_organization_id_index";`);

    this.addSql(`drop index concurrently if exists "session_user_id_index";`);

    this.addSql(`drop index concurrently if exists "team_organization_id_index";`);

    this.addSql(`drop index concurrently if exists "team_member_team_id_index";`);
    this.addSql(`drop index concurrently if exists "team_member_user_id_index";`);
  }

}
