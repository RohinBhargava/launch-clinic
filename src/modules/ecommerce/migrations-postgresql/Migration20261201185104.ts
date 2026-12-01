import { Migration } from '@mikro-orm/migrations';

export class Migration20261201185104 extends Migration {

  override name = 'Migration20261201185104';

  override up(): void | Promise<void> {
    this.addSql(`create table "processed_job" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "queue" text not null, "job_id" text not null, primary key ("id"));`);
    this.addSql(`alter table "processed_job" add constraint "processed_job_queue_job_id_unique" unique ("queue", "job_id");`);

    this.addSql(`alter table "order" add "idempotency_key" text null;`);
    this.addSql(`alter table "order" add constraint "order_idempotency_key_unique" unique ("idempotency_key");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "processed_job" cascade;`);

    this.addSql(`alter table "order" drop constraint "order_idempotency_key_unique";`);
    this.addSql(`alter table "order" drop column "idempotency_key";`);
  }

}
