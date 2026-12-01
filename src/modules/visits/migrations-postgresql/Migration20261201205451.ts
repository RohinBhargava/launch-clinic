import { Migration } from '@mikro-orm/migrations';

// The unique index behind a patient registration's Idempotency-Key, built
// CONCURRENTLY so writes to patients are not blocked while it builds, then attached as the
// constraint. Outside a transaction, as CONCURRENTLY requires; every
// statement is safe to repeat. When every migration runs in one uncommitted
// transaction (a database created from scratch in tests), the table is not
// visible here and there is nothing to do.
export class Migration20261201205451 extends Migration {
  override name = 'Migration20261201205451';

  override isTransactional(): boolean {
    return false;
  }

  override async up(): Promise<void> {
    const [{ visible }] = (await this.execute(
      `select to_regclass('patient') is not null as visible`
    )) as Array<{ visible: boolean }>;
    if (!visible) return;
    await this.execute(
      `create unique index concurrently if not exists "patient_organization_id_idempotency_key_unique" on "patient" ("organization_id", "idempotency_key");`
    );
    const [{ attached }] = (await this.execute(
      `select exists (select 1 from pg_constraint where conname = 'patient_organization_id_idempotency_key_unique') as attached`
    )) as Array<{ attached: boolean }>;
    if (!attached) {
      await this.execute(
        `alter table "patient" add constraint "patient_organization_id_idempotency_key_unique" unique using index "patient_organization_id_idempotency_key_unique";`
      );
    }
  }

  override async down(): Promise<void> {
    await this.execute(
      `alter table "patient" drop constraint if exists "patient_organization_id_idempotency_key_unique";`
    );
    await this.execute(
      `drop index concurrently if exists "patient_organization_id_idempotency_key_unique";`
    );
  }
}
