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

  // Rows written as plain dates are copied back 500 at a time, by id, so
  // no single statement locks the whole table.
  override async down(): Promise<void> {
    let after = '00000000-0000-0000-0000-000000000000';
    for (;;) {
      const rows = (await this.execute(
        `select "id"::text as id from "encounter"
          where "id" > ? and "visit_date" is null and "visit_date_sealed" not like 'v_:%'
          order by "id" limit 500`,
        [after]
      )) as Array<{ id: string }>;
      if (rows.length === 0) break;
      await this.execute(
        `update "encounter" set "visit_date" = "visit_date_sealed"::timestamptz(6) where "id" = any(?::uuid[])`,
        [rows.map((row) => row.id)]
      );
      if (rows.length < 500) break;
      after = rows[rows.length - 1].id;
    }
    await this.execute(`alter table "encounter" alter column "visit_date" set not null;`);
    await this.execute(`alter table "encounter" drop column "visit_date_sealed";`);
  }
}
