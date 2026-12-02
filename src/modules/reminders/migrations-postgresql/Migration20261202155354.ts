import { Migration } from '@mikro-orm/migrations';

// One waiting reminder job per visit, enforced by the database. A waiting job
// that duplicates an older one for the same visit is moved to the dead-letter
// set (kept for inspection). On a queue small enough to index in a moment the
// partial unique index is built here; on a large one Migration20261202155355
// builds it concurrently.
export class Migration20261202155354 extends Migration {
  override name = 'Migration20261202155354';

  override async up(): Promise<void> {
    // Duplicates are retired 500 rows per statement, so no single statement
    // updates the whole queue table.
    for (;;) {
      const moved = (await this.execute(
        `with ranked as (
           select "id", row_number() over (partition by "visit_id" order by "created_at", "id") as position
           from "reminders_event_record"
           where "processed" = false and "dead_lettered_at" is null
         ), batch as (
           select "id" from ranked where position > 1 limit 500
         )
         update "reminders_event_record"
         set "dead_lettered_at" = now(), "last_error" = 'duplicate of an earlier waiting job for this visit'
         where "id" in (select "id" from batch)
         returning "id"`
      )) as Array<{ id: string }>;
      if (moved.length === 0) break;
    }
    const [{ small }] = (await this.execute(
      `select count(*) < 10000 as small from (select 1 from "reminders_event_record" limit 10000) sample`
    )) as Array<{ small: boolean }>;
    if (small) {
      await this.execute(
        `create unique index if not exists "reminders_event_record_waiting_visit_unique" on "reminders_event_record" ("visit_id") where "processed" = false and "dead_lettered_at" is null`
      );
    }
  }

  override async down(): Promise<void> {
    await this.execute(
      `drop index if exists "reminders_event_record_waiting_visit_unique"`
    );
  }
}
