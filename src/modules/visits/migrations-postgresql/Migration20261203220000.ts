import { Migration } from '@mikro-orm/migrations';

// Demo sandbox AI allowance counts (DemoSandboxAiUsage in @launch-clinic/core):
// one row per sandbox and kind of use, incremented by an atomic upsert on the
// unique (sandbox_id, use). No personal data; the sandbox sweep deletes them.
export class Migration20261203220000 extends Migration {
  override name = 'Migration20261203220000';

  override up(): void | Promise<void> {
    this.addSql(
      `create table "demo_sandbox_ai_usage" ("id" uuid not null, "created_at" timestamptz not null, "updated_at" timestamptz not null, "retention_anonymized_at" timestamptz null, "sandbox_id" text not null, "use" text not null, "count" int not null, "window_ends_at" timestamptz not null, primary key ("id"));`
    );
    this.addSql(
      `alter table "demo_sandbox_ai_usage" add constraint "demo_sandbox_ai_usage_sandbox_id_use_unique" unique ("sandbox_id", "use");`
    );
  }

  override down(): void | Promise<void> {
    this.addSql(`drop table if exists "demo_sandbox_ai_usage" cascade;`);
  }
}
