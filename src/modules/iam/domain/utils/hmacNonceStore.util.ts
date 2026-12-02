/**
 * Replay protection for IAM's signed internal routes, shared by every IAM
 * instance. IAM has no Redis, so nonces are claimed in its database: an
 * insert that only succeeds for a new nonce, or one whose window has passed.
 */
export type SqlExecute = (sql: string, params?: unknown[]) => Promise<unknown>;

/** Claims are pruned of expired rows, 500 at a time, every this many claims. */
const PRUNE_EVERY = 200;

export function sqlHmacNonceStore(execute: () => SqlExecute) {
  let claims = 0;
  return {
    async claim(key: string, ttlMs: number): Promise<boolean> {
      const run = execute();
      const rows = (await run(
        `insert into "hmac_nonce" ("id", "created_at", "updated_at", "nonce_key", "expires_at")
         values (gen_random_uuid(), now(), now(), ?, now() + (? * interval '1 millisecond'))
         on conflict ("nonce_key") do update
           set "expires_at" = excluded."expires_at", "updated_at" = now()
           where "hmac_nonce"."expires_at" <= now()
         returning "id"`,
        [key, Math.max(1, Math.ceil(ttlMs))]
      )) as unknown[];
      claims += 1;
      if (claims % PRUNE_EVERY === 0) {
        await run(
          `delete from "hmac_nonce" where "id" in (select "id" from "hmac_nonce" where "expires_at" < now() limit 500)`
        );
      }
      return rows.length > 0;
    }
  };
}
