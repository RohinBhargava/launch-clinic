import { Migration } from '@mikro-orm/migrations';

// The encounter's date of service is health information (phi): the column
// becomes text to hold its sealed value. Existing dates are written as ISO
// 8601 UTC, the form the field is serialized in; Migration20261201214403
// then seals them.
export class Migration20261201214402 extends Migration {
  override name = 'Migration20261201214402';

  override up(): void | Promise<void> {
    this.addSql(
      `alter table "encounter" alter column "visit_date" type text using (to_char("visit_date" at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));`
    );
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "encounter" alter column "visit_date" type timestamptz(6) using ("visit_date"::timestamptz(6));`
    );
  }
}
