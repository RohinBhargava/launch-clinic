import { Migration } from '@mikro-orm/migrations';

// hmac_nonce: replay nonces of signed internal requests, shared by every IAM
// instance (a new table; nothing existing changes).
export class Migration20261202233000 extends Migration {

  override name = 'Migration20261202233000';

  override up(): void | Promise<void> {
    this.addSql(`create table "hmac_nonce" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "nonce_key" text not null, "expires_at" timestamptz not null, primary key ("id"));`);
    this.addSql(`alter table "hmac_nonce" add constraint "hmac_nonce_nonce_key_unique" unique ("nonce_key");`);
    this.addSql(`create index "hmac_nonce_expires_at_index" on "hmac_nonce" ("expires_at");`);
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "hmac_nonce" cascade;`);
  }

}
