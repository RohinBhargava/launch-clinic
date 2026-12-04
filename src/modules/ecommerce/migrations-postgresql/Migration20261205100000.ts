import { Migration } from '@mikro-orm/migrations';

const TABLES = ['cart', 'order', 'payment', 'order_event_record'] as const;

/**
 * The work of Migration20261205100001 for a table that holds no rows yet (a
 * new database): plain statements are instant there, and that migration
 * cannot see tables created in this same uncommitted run.
 */
export const TENANT_KEYS: ReadonlyArray<{
  table: (typeof TABLES)[number];
  create: string;
  drop?: string;
}> = [
  ...TABLES.map((table) => ({
    table,
    create: `create index concurrently if not exists "${table}_organization_id_index" on "${table}" ("organization_id")`
  })),
  // The shopper's lookups and one-open-cart key move to the sealed id's
  // blind index. The plaintext keys stay until Migration20261205100002 has
  // filled the blind index for every row, and go in the contract step.
  {
    table: 'cart',
    create: `create index concurrently if not exists "cart_organization_id_customer_id_sealed_idx_status_index" on "cart" ("organization_id", "customer_id_sealed_idx", "status", "created_at")`
  },
  {
    table: 'cart',
    create: `create unique index concurrently if not exists "cart_organization_id_customer_open_unique" on "cart" ("organization_id", "customer_id_sealed_idx") where "status" = 'open' and "customer_id_sealed_idx" is not null`
  },
  {
    table: 'order',
    create: `create index concurrently if not exists "order_organization_id_customer_id_sealed_idx_created_at_index" on "order" ("organization_id", "customer_id_sealed_idx", "created_at")`
  },
  {
    table: 'order',
    create: `create unique index concurrently if not exists "order_organization_id_idempotency_key_unique" on "order" ("organization_id", "idempotency_key")`,
    drop: `alter table "order" drop constraint if exists "order_idempotency_key_unique"`
  },
  {
    table: 'payment',
    create: `create unique index concurrently if not exists "payment_organization_id_idempotency_key_unique" on "payment" ("organization_id", "idempotency_key")`,
    drop: `alter table "payment" drop constraint if exists "payment_idempotency_key_unique"`
  }
];

// Every shop row holding a customer's data gets a required tenant column:
// the tenant its encrypted columns are sealed under (the store's own,
// 'ecommerce:store', for every row written so far). Adding a NOT NULL column
// with a constant default is a catalog change in Postgres 11+, with no table
// rewrite. Indexes and the tenant-scoped unique keys are built concurrently
// by Migration20261205100001 on tables that hold rows; an empty table gets
// them here.
export class Migration20261205100000 extends Migration {
  override name = 'Migration20261205100000';

  override async up(): Promise<void> {
    for (const table of TABLES)
      this.addSql(
        `alter table "${table}" add column if not exists "organization_id" text not null default 'ecommerce:store';`
      );
    // Expand step for sealing the shopper's id: this release writes the
    // sealed value and its blind index to new columns; the previous release
    // keeps reading the plaintext customer_id, which stays as it is until
    // the contract step drops it.
    for (const table of ['cart', 'order'])
      this.addSql(
        `alter table "${table}" add column if not exists "customer_id_sealed" text null, add column if not exists "customer_id_sealed_idx" text null;`
      );
    for (const table of TABLES) {
      const keys = TENANT_KEYS.filter((key) => key.table === table);
      const statements = keys
        .flatMap((key) => [key.create, ...(key.drop ? [key.drop] : [])])
        .map((sql) => sql.replace(' concurrently', '') + ';')
        .join(' ');
      this.addSql(
        `do $$ begin if not exists (select 1 from "${table}" limit 1) then ${statements} end if; end $$;`
      );
    }
  }

  override async down(): Promise<void> {
    this.addSql(
      `do $$ begin if not exists (select 1 from pg_constraint where conname = 'order_idempotency_key_unique') then alter table "order" add constraint "order_idempotency_key_unique" unique ("idempotency_key"); end if; end $$;`
    );
    this.addSql(
      `do $$ begin if not exists (select 1 from pg_constraint where conname = 'payment_idempotency_key_unique') then alter table "payment" add constraint "payment_idempotency_key_unique" unique ("idempotency_key"); end if; end $$;`
    );
    for (const table of ['cart', 'order'])
      this.addSql(
        `alter table "${table}" drop column if exists "customer_id_sealed", drop column if exists "customer_id_sealed_idx";`
      );
    for (const table of TABLES)
      this.addSql(`alter table "${table}" drop column if exists "organization_id";`);
  }
}
