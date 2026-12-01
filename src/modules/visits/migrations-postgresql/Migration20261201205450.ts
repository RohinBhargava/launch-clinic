import { Migration } from '@mikro-orm/migrations';

export class Migration20261201205450 extends Migration {

  override name = 'Migration20261201205450';

  override up(): void | Promise<void> {
    this.addSql(`alter table "patient" add "idempotency_key" text null;`);

    this.addSql(`alter table "visit_summary_job" add "trace_parent" text null, add "trace_state" text null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(`alter table "patient" drop column "idempotency_key";`);

    this.addSql(`alter table "visit_summary_job" drop column "trace_parent", drop column "trace_state";`);
  }

}
