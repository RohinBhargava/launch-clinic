import { Migration } from '@mikro-orm/migrations';

// Expand step for encrypting users', invitations' and sessions' personal
// fields. The release still running during the deploy reads and writes the
// existing columns as plaintext and looks users up by them, so they stay as
// they are, with their unique constraint; this release writes the sealed value
// to new *_sealed columns (and the email blind index to *_sealed_idx) and keeps
// the plaintext columns current too. The plaintext columns become nullable
// (this release fills them on every write; the previous one always does). The
// contract step drops them once no instance of the previous release is left
// (docs/runbooks/database-migrations.md).
const SEALED: Record<string, readonly string[]> = {
  user: ['email', 'name', 'first_name', 'last_name', 'image', 'phone_number'],
  invitation: ['email'],
  session: ['ip_address', 'user_agent']
};
const NOT_NULL: Record<string, readonly string[]> = {
  user: ['email', 'name', 'first_name', 'last_name'],
  invitation: ['email']
};

export class Migration20261201191218 extends Migration {
  override name = 'Migration20261201191218';

  override up(): void | Promise<void> {
    for (const [table, columns] of Object.entries(SEALED)) {
      const added = columns.map(
        (column) => `add column if not exists "${column}_sealed" text null`
      );
      if (table !== 'session')
        added.push(`add column if not exists "email_sealed_idx" text null`);
      this.addSql(`alter table "${table}" ${added.join(', ')};`);
    }
    for (const [table, columns] of Object.entries(NOT_NULL)) {
      this.addSql(
        `alter table "${table}" ${columns.map((column) => `alter column "${column}" drop not null`).join(', ')};`
      );
    }
    // On a small table the unique constraint is built here, holding the
    // write lock only for a moment; a large table gets it from
    // Migration20261202190000, which builds the index CONCURRENTLY first.
    this.addSql(`do $$ begin
  if (select count(*) from (select 1 from "user" limit 10000) as sample) < 10000 then
    alter table "user" add constraint "user_email_sealed_idx_unique" unique ("email_sealed_idx");
  end if;
end $$;`);
  }

  override down(): void | Promise<void> {
    this.addSql(
      `alter table "user" drop constraint if exists "user_email_sealed_idx_unique";`
    );
    for (const [table, columns] of Object.entries(NOT_NULL)) {
      this.addSql(
        `alter table "${table}" ${columns.map((column) => `alter column "${column}" set not null`).join(', ')};`
      );
    }
    for (const [table, columns] of Object.entries(SEALED)) {
      const dropped = columns.map(
        (column) => `drop column if exists "${column}_sealed"`
      );
      if (table !== 'session') dropped.push(`drop column if exists "email_sealed_idx"`);
      this.addSql(`alter table "${table}" ${dropped.join(', ')};`);
    }
  }
}
