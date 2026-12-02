import { Migration } from '@mikro-orm/migrations';

// An index on invitation.team_id, the team an invitation adds someone to,
// built CONCURRENTLY so invitations keep being written while it builds; that
// cannot run inside a transaction. When every migration runs in one
// uncommitted transaction (the test harness) the table is not visible yet
// and there is nothing to do.
export class Migration20261202214335 extends Migration {
  override name = 'Migration20261202214335';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('invitation') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create index concurrently if not exists "invitation_team_id_index" on "invitation" ("team_id");`
    );
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index concurrently if exists "invitation_team_id_index";`
    );
  }
}
