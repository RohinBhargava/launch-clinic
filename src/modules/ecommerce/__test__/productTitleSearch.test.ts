import { randomUUID } from 'node:crypto';
import {
  cleanupTestDatabase,
  setupTestDatabase,
  TestSetupResult
} from './test-utils';

// The catalog's title search is a case-insensitive contains
// (catalogLookup.service.ts). A b-tree index cannot serve `ILIKE '%term%'`;
// the product_title_trgm_index (pg_trgm GIN) can, so the search does not
// read every product as the catalog grows.
describe('product title search index', () => {
  let setup: TestSetupResult;

  beforeAll(async () => {
    setup = await setupTestDatabase();
  });

  afterAll(async () => {
    await cleanupTestDatabase();
  });

  it('serves a contains-search on title from the trigram index', async () => {
    const connection = setup.orm!.em.getConnection();
    const [index] = (await connection.execute(
      `select indexdef from pg_indexes where indexname = 'product_title_trgm_index'`
    )) as Array<{ indexdef: string }>;
    expect(index?.indexdef).toMatch(/gin \(title gin_trgm_ops\)/);

    const now = new Date().toISOString();
    await connection.execute(
      `insert into product (id, created_at, updated_at, external_id, handle, title)
       select gen_random_uuid(), ?, ?, 'ext-' || n, 'handle-' || n, 'Product number ' || n
       from generate_series(1, 200) n`,
      [now, now]
    );
    await connection.execute(
      `insert into product (id, created_at, updated_at, external_id, handle, title) values (?, ?, ?, 'ext-x', 'handle-x', 'Lavender Calm Tea')`,
      [randomUUID(), now, now]
    );
    await connection.execute('analyze product');

    // A small test table is cheaper to scan than to look up, so the planner
    // is told not to scan: what is checked is that the index can serve the
    // query at all (a b-tree on title could not).
    const plan = (await setup.orm!.em.fork().transactional(async (em) => {
      const run = (sql: string) =>
        em
          .getConnection()
          .execute(sql, [], 'all', em.getTransactionContext());
      await run('set local enable_seqscan = off');
      return run(
        `explain select id from product where title ilike '%calm tea%'`
      );
    })) as Array<{ 'QUERY PLAN': string }>;
    const text = plan.map((row) => row['QUERY PLAN']).join('\n');
    expect(text).toContain('product_title_trgm_index');
  });
});
