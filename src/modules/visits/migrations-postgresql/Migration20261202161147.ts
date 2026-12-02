import { Migration } from '@mikro-orm/migrations';

export class Migration20261202161147 extends Migration {

  override name = 'Migration20261202161147';

  override up(): void | Promise<void> {
    this.addSql(`alter table "visit_summary_job" add "result" text null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "visit_summary_job" drop column "result";`);
  }

}
