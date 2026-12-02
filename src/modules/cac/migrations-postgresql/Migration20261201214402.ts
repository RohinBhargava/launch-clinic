import { Migration } from '@mikro-orm/migrations';

// The encounter's date of service is health information (phi) and is now
// stored sealed, in a new text column. This is the expand step of an
// expand/contract change: the old timestamptz column stays (made nullable)
// so the release still running during a rolling deploy keeps reading and
// writing it. Migration20261201214403 copies and seals the existing dates;
// the contract step (docs/runbooks/database-migrations.md) re-copies rows
// the old release wrote during the rollout and drops the old column.
export class Migration20261201214402 extends Migration {
  override name = 'Migration20261201214402';

  override up(): void | Promise<void> {
    this.addSql(`alter table "encounter" add column "visit_date_sealed" text null;`);
    this.addSql(`alter table "encounter" alter column "visit_date" drop not null;`);
  }

  override down(): void | Promise<void> {
    this.addSql(
      `update "encounter" set "visit_date" = "visit_date_sealed"::timestamptz(6) where "visit_date" is null and "visit_date_sealed" not like 'v_:%';`
    );
    this.addSql(`alter table "encounter" alter column "visit_date" set not null;`);
    this.addSql(`alter table "encounter" drop column "visit_date_sealed";`);
  }
}
