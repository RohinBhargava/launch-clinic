import { Migration } from '@mikro-orm/migrations';

export class Migration20261128204223 extends Migration {

  override name = 'Migration20261128204223';

  override up(): void | Promise<void> {
    this.addSql(`create table "assistant_record" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "message" text not null, primary key ("id"));`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "assistant_record" cascade;`);
  }
}
