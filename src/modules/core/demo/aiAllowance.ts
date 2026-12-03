import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { EntityManager, InferEntity } from '@mikro-orm/core';
import { v4 } from 'uuid';
import { sqlBaseProperties } from '../persistence/sql.base.properties';
import { isSandboxEmail, SANDBOX_LIFETIME_MINUTES } from './sandbox.constants';
import type { PurgeCounts } from './tenantPurge';

/**
 * How much AI one demo sandbox may use, whoever of its three people asks.
 * Past it the request is refused before any model is called. The shared
 * password demo and real clinics have no such cap.
 */
export const SANDBOX_AI_ALLOWANCE = {
  /** Assistant turns: a new task, or a decision on a paused tool call. */
  assistant: 30,
  /** Visit summaries, from the visit page or through the assistant. */
  summary: 20
} as const;

export type SandboxAiUse = keyof typeof SANDBOX_AI_ALLOWANCE;

/** Sent with a 429 when a sandbox has used its allowance. */
export const SANDBOX_AI_ALLOWANCE_USED =
  'This sandbox has used its AI allowance. Start a new one from the home page to keep going.';

/** Sent with a 503 when the use could not be counted, so the AI call was not made. */
export const SANDBOX_AI_ALLOWANCE_UNAVAILABLE =
  'The AI allowance for this sandbox could not be checked just now, so nothing was sent. Try again in a moment.';

/** A count stays this long, longer than a sandbox lives, so it never resets while the sandbox exists. */
const ALLOWANCE_WINDOW_MINUTES = SANDBOX_LIFETIME_MINUTES + 60;

/**
 * One sandbox's count of one kind of AI use, in the database of the service
 * that does the counting (assistant, visits). It holds the sandbox's short id,
 * the kind of use and a number: no personal data. The sandbox sweep deletes a
 * sandbox's rows with the rest of its data (purgeSandboxAiUsage); the retention
 * job removes any it missed after a day.
 */
export const DemoSandboxAiUsage = defineComplianceEntity({
  name: 'DemoSandboxAiUsage',
  tableName: 'demo_sandbox_ai_usage',
  retention: {
    duration: RetentionDuration.days(1),
    action: 'delete'
  },
  uniques: [{ properties: ['sandboxId', 'use'] }],
  properties: {
    ...sqlBaseProperties,
    // The short id in the sandbox's sign-in addresses (sandboxShortId).
    sandboxId: fp.string().compliance('none'),
    use: fp.string().compliance('none'),
    count: fp.integer().compliance('none'),
    windowEndsAt: fp.datetime().compliance('none')
  }
});

export type DemoSandboxAiUsage = InferEntity<typeof DemoSandboxAiUsage>;

/**
 * No organization has this id. The allowance counts belong to a sandbox, not
 * to one of its clinics, so they are written and deleted through an entity
 * manager bound to it: never through an unbound one.
 */
export const SANDBOX_SHARED_TENANT = '_demo-sandbox';

/** The short id IAM puts in a sandbox's sign-in addresses (see sandboxOfSession). */
export const sandboxShortId = (sandboxId: string): string =>
  sandboxId.slice(0, 8);

/**
 * The sandbox a session belongs to, from the sign-in address IAM puts in
 * every session token: `<person>.<sandbox short id>@sandbox.launch-clinic.example`.
 * The three people of one sandbox share the short id.
 */
export function sandboxOfSession(session: unknown): string | undefined {
  const email = (session as { email?: unknown } | undefined)?.email;
  if (typeof email !== 'string' || !isSandboxEmail(email)) return undefined;
  const local = email.slice(0, email.indexOf('@'));
  return local.slice(local.lastIndexOf('.') + 1) || undefined;
}

/** The table, in the schema the service's ORM writes to. */
function usageTable(em: EntityManager): string {
  const schema = em.config.get('schema');
  return schema
    ? `"${schema}"."demo_sandbox_ai_usage"`
    : '"demo_sandbox_ai_usage"';
}

/**
 * Adds one use in a single statement and returns the new count. Two requests
 * at once each get their own number (the unique key serializes them). A
 * count whose window has passed starts again from one.
 */
async function recordUse(
  em: EntityManager,
  sandbox: string,
  use: SandboxAiUse
): Promise<number> {
  const table = usageTable(em);
  const rows = (await em.getConnection().execute(
    `insert into ${table} as existing
       ("id", "created_at", "updated_at", "sandbox_id", "use", "count", "window_ends_at")
     values (?, now(), now(), ?, ?, 1, now() + make_interval(mins => ?))
     on conflict ("sandbox_id", "use") do update set
       "count" = case when existing."window_ends_at" <= now() then 1 else existing."count" + 1 end,
       "window_ends_at" = case when existing."window_ends_at" <= now() then excluded."window_ends_at" else existing."window_ends_at" end,
       "updated_at" = now()
     returning "count"`,
    [v4(), sandbox, use, ALLOWANCE_WINDOW_MINUTES],
    'all'
  )) as Array<{ count: number | string }>;
  const count = Number(rows?.[0]?.count);
  if (!Number.isInteger(count) || count < 1)
    throw new Error('The allowance upsert returned no count');
  return count;
}

export type SandboxAiAllowanceResult =
  | { allowed: true; sandbox?: string; remaining?: number }
  | {
      allowed: false;
      sandbox: string;
      /** `used`: the allowance is gone (429). `unavailable`: the use could not be counted (503). */
      reason: 'used' | 'unavailable';
      remaining: 0;
    };

/**
 * Counts one use of the sandbox's AI allowance and says whether it was still
 * there. Anyone not in a sandbox is always allowed, and no database is
 * touched for them. The count lives in the service's own Postgres database.
 *
 * It fails closed: if the use cannot be recorded (after one retry, for a
 * pooled connection that was cut while the service slept), a sandbox request
 * is refused with reason `unavailable`, and the failure is logged with the
 * sandbox's short id and the kind of use only.
 */
export async function takeSandboxAiAllowance(
  entityManager: () => EntityManager,
  session: unknown,
  use: SandboxAiUse,
  log: { error: (message: string, meta?: Record<string, unknown>) => void }
): Promise<SandboxAiAllowanceResult> {
  const sandbox = sandboxOfSession(session);
  if (!sandbox) return { allowed: true };
  let count: number | undefined;
  let failure: unknown;
  for (let attempt = 0; attempt < 2 && count === undefined; attempt++) {
    try {
      count = await recordUse(entityManager(), sandbox, use);
    } catch (error) {
      failure = error;
    }
  }
  if (count === undefined) {
    log.error(
      'Demo sandbox AI allowance could not be recorded; the AI call was refused',
      {
        sandboxId: sandbox,
        use,
        errorType: failure instanceof Error ? failure.name : typeof failure
      }
    );
    return { allowed: false, sandbox, reason: 'unavailable', remaining: 0 };
  }
  const limit = SANDBOX_AI_ALLOWANCE[use];
  if (count > limit)
    return { allowed: false, sandbox, reason: 'used', remaining: 0 };
  return { allowed: true, sandbox, remaining: limit - count };
}

/** The status and text a route answers with when takeSandboxAiAllowance refuses. */
export const sandboxAiRefusal = (reason: 'used' | 'unavailable') =>
  reason === 'used'
    ? { status: 429 as const, message: SANDBOX_AI_ALLOWANCE_USED }
    : { status: 503 as const, message: SANDBOX_AI_ALLOWANCE_UNAVAILABLE };

/**
 * Deletes one sandbox's allowance counts, for the sandbox sweep. A service
 * whose ORM does not know the table (it counts nothing) deletes nothing.
 */
export async function purgeSandboxAiUsage(
  em: EntityManager,
  sandboxId: string
): Promise<PurgeCounts> {
  const known = [...em.getMetadata().getAll().values()].some(
    (meta) => meta.className === 'DemoSandboxAiUsage'
  );
  if (!known) return {};
  const deleted = await em.nativeDelete(DemoSandboxAiUsage, {
    sandboxId: sandboxShortId(sandboxId)
  });
  return { demo_sandbox_ai_usage: deleted };
}
