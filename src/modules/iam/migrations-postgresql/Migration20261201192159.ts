import { Migration } from '@mikro-orm/migrations';

export class Migration20261201192159 extends Migration {
  override name = 'Migration20261201192159';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    // When every migration runs in one uncommitted transaction (the test
    // harness), the tables are not visible here yet and there is nothing to do.
    const [{ visible }] = (await this.execute(
      `select to_regclass('invitation') is not null and to_regclass('member') is not null and to_regclass('organization_role') is not null and to_regclass('team') is not null and to_regclass('team_member') is not null and to_regclass('session') is not null and to_regclass('account') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create index concurrently if not exists "invitation_organization_id_index" on "invitation" ("organization_id");`
    );
    await this.execute(
      `create index concurrently if not exists "member_organization_id_index" on "member" ("organization_id");`
    );
    await this.execute(
      `create index concurrently if not exists "member_user_id_index" on "member" ("user_id");`
    );
    await this.execute(
      `create index concurrently if not exists "organization_role_organization_id_index" on "organization_role" ("organization_id");`
    );
    await this.execute(
      `create index concurrently if not exists "team_organization_id_index" on "team" ("organization_id");`
    );
    await this.execute(
      `create index concurrently if not exists "team_member_team_id_index" on "team_member" ("team_id");`
    );
    await this.execute(
      `create index concurrently if not exists "team_member_user_id_index" on "team_member" ("user_id");`
    );
    await this.execute(
      `create index concurrently if not exists "session_user_id_index" on "session" ("user_id");`
    );
    await this.execute(
      `create index concurrently if not exists "account_user_id_index" on "account" ("user_id");`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "account_user_id_index";`
    );
    await this.execute(
      `drop index concurrently if exists "invitation_organization_id_index";`
    );
    await this.execute(
      `drop index concurrently if exists "member_organization_id_index";`
    );
    await this.execute(
      `drop index concurrently if exists "member_user_id_index";`
    );
    await this.execute(
      `drop index concurrently if exists "organization_role_organization_id_index";`
    );
    await this.execute(
      `drop index concurrently if exists "session_user_id_index";`
    );
    await this.execute(
      `drop index concurrently if exists "team_organization_id_index";`
    );
    await this.execute(
      `drop index concurrently if exists "team_member_team_id_index";`
    );
    await this.execute(
      `drop index concurrently if exists "team_member_user_id_index";`
    );
  }
}
