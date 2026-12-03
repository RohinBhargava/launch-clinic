import { Migration } from '@mikro-orm/migrations';

// Lookup keys that must be unique: one account per provider identity, one
// session per token, one membership per user in an organization and per team.
// The indexes are built concurrently so sign-in keeps writing while they
// build; that cannot run in a transaction.
export class Migration20261201205105 extends Migration {
  override name = 'Migration20261201205105';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    // When every migration runs in one uncommitted transaction (the test
    // harness), the tables are not visible here yet and there is nothing to do.
    const [{ visible }] = (await this.execute(
      `select to_regclass('account') is not null and to_regclass('session') is not null and to_regclass('member') is not null and to_regclass('team_member') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create unique index concurrently if not exists "account_provider_id_account_id_unique" on "account" ("provider_id", "account_id");`
    );
    await this.execute(
      `do $$ begin if not exists (select 1 from pg_constraint where conname = 'account_provider_id_account_id_unique') then alter table "account" add constraint "account_provider_id_account_id_unique" unique using index "account_provider_id_account_id_unique"; end if; end $$;`
    );
    await this.execute(
      `create unique index concurrently if not exists "session_token_unique" on "session" ("token");`
    );
    await this.execute(
      `do $$ begin if not exists (select 1 from pg_constraint where conname = 'session_token_unique') then alter table "session" add constraint "session_token_unique" unique using index "session_token_unique"; end if; end $$;`
    );
    await this.execute(
      `create unique index concurrently if not exists "member_organization_id_user_id_unique" on "member" ("organization_id", "user_id");`
    );
    await this.execute(
      `do $$ begin if not exists (select 1 from pg_constraint where conname = 'member_organization_id_user_id_unique') then alter table "member" add constraint "member_organization_id_user_id_unique" unique using index "member_organization_id_user_id_unique"; end if; end $$;`
    );
    await this.execute(
      `create unique index concurrently if not exists "team_member_team_id_user_id_unique" on "team_member" ("team_id", "user_id");`
    );
    await this.execute(
      `do $$ begin if not exists (select 1 from pg_constraint where conname = 'team_member_team_id_user_id_unique') then alter table "team_member" add constraint "team_member_team_id_user_id_unique" unique using index "team_member_team_id_user_id_unique"; end if; end $$;`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `alter table "session" drop constraint if exists "session_token_unique";`
    );
    await this.execute(
      `alter table "member" drop constraint if exists "member_organization_id_user_id_unique";`
    );
    await this.execute(
      `alter table "team_member" drop constraint if exists "team_member_team_id_user_id_unique";`
    );
    await this.execute(
      `alter table "account" drop constraint if exists "account_provider_id_account_id_unique";`
    );
  }
}
