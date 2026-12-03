import {
  ForeignKeyConstraintViolationException,
  type EntityManager,
  type EntityMetadata
} from '@mikro-orm/core';

/**
 * The audit trail is append-only, and a sandbox purge never touches it.
 *
 * An entity counts as audit when its name says so (`PhiAuditEvent`,
 * `PersonalDataAuditEvent`, an `AuditLog`) or when the database guards its
 * rows with an append-only trigger. Those rows hold ids and actions, never
 * health data or names. They stay where they are; the IAM sandbox registry
 * (`demo_sandbox`) keeps a permanent record of which organizations were
 * sandboxes, which is how a reader of the audit trail tells a sandbox row
 * from a real one. See the "Audit" section of the README.
 */
export function isAuditEntity(meta: EntityMetadata): boolean {
  if (/Audit(Event|Log|Trail)$/i.test(meta.className)) return true;
  return (meta.triggers ?? []).some(
    (trigger) =>
      /append_only/i.test(trigger.name ?? '') ||
      (trigger.events ?? []).some((event) => event === 'delete')
  );
}

/** One kind of row to delete: every entity with `property`, where it is one of `values`. */
export type PurgeStep = {
  property: string;
  values: string[];
  /** The values are organization ids: each is deleted through a manager bound to it. */
  tenant?: boolean;
  /** Only these entities (class names); every entity with the property when left out. */
  only?: string[];
};

export type PurgeCounts = Record<string, number>;

/**
 * Where a purge gets its entity managers. Every manager is bound before it
 * is used, the way the service's own DI factory binds one:
 * - `forTenant(organizationId)` for rows of one clinic;
 * - `shared` for rows that belong to no clinic (sign-ins, a shopper's cart),
 *   bound by the service to the context those rows are encrypted under.
 */
export type PurgeScope = {
  forTenant?: (organizationId: string) => EntityManager;
  shared?: EntityManager;
};

const metadataOf = (em: EntityManager): EntityMetadata[] =>
  [...em.getMetadata().getAll().values()].filter(
    (meta) => !meta.abstract && !meta.embeddable && !meta.virtual && !meta.view
  );

type Job = { meta: EntityMetadata; step: PurgeStep; value: string };

function plan(scope: PurgeScope, steps: PurgeStep[], keepAudit: boolean) {
  for (const step of steps) {
    if (!step.tenant && !scope.shared)
      throw new Error(
        `Purging by ${step.property} needs a shared entity manager bound by the service`
      );
    if (step.tenant && !scope.forTenant)
      throw new Error('Purging a clinic needs a manager bound to that clinic');
  }
  const firstTenant = steps.find((step) => step.tenant)?.values.find(Boolean);
  const reference =
    scope.shared ?? (firstTenant ? scope.forTenant!(firstTenant) : undefined);
  if (!reference) return { jobs: [] as Job[], managerFor: () => reference! };
  const metas = metadataOf(reference).filter(
    (meta) => !keepAudit || !isAuditEntity(meta)
  );
  const jobs: Job[] = [];
  for (const step of steps) {
    const values = [...new Set(step.values.filter(Boolean))];
    for (const meta of metas) {
      if (!meta.properties[step.property as never]) continue;
      if (step.only && !step.only.includes(meta.className)) continue;
      for (const value of values) jobs.push({ meta, step, value });
    }
  }
  const managerFor = (job: Job) =>
    job.step.tenant ? scope.forTenant!(job.value) : scope.shared!;
  return { jobs, managerFor };
}

/**
 * Deletes a sandbox's rows from this service's database and returns how many
 * rows went from each table.
 *
 * It finds the tables from the ORM's own metadata, so a table added later
 * with an `organizationId` is purged too without anyone remembering to list
 * it. Rows of a clinic are deleted through an entity manager bound to that
 * clinic (the framework's tenant context), so the purge stays inside the
 * sandbox's own clinics; deletes are native, so no encrypted column (sealed
 * or legacy plaintext) is read or written on the way.
 *
 * Tables are emptied in whatever order the foreign keys allow: a delete a
 * foreign key refuses is tried again after the others. Audit tables are
 * skipped (see isAuditEntity). Running it twice is harmless.
 */
export async function purgeRows(
  scope: PurgeScope,
  steps: PurgeStep[],
  options: { maxPasses?: number } = {}
): Promise<PurgeCounts> {
  const { jobs, managerFor } = plan(scope, steps, true);
  let pending = jobs;
  const counts: PurgeCounts = {};
  const maxPasses = options.maxPasses ?? 6;
  for (let pass = 0; pending.length && pass < maxPasses; pass++) {
    const refused: Job[] = [];
    let lastError: unknown;
    for (const job of pending) {
      try {
        const deleted = await managerFor(job).nativeDelete(job.meta.class, {
          [job.step.property]: job.value
        } as never);
        const table = job.meta.tableName ?? job.meta.className;
        counts[table] = (counts[table] ?? 0) + deleted;
      } catch (error) {
        if (!(error instanceof ForeignKeyConstraintViolationException))
          throw error;
        refused.push(job);
        lastError = error;
      }
    }
    if (refused.length === pending.length) throw lastError;
    pending = refused;
  }
  if (pending.length)
    throw new Error(
      `Could not delete every row: ${pending.map((job) => job.meta.className).join(', ')}`
    );
  return counts;
}

/** Rows there for these values, per table (audit tables included), counted in the database. */
export async function countRows(
  scope: PurgeScope,
  steps: PurgeStep[]
): Promise<PurgeCounts> {
  const { jobs, managerFor } = plan(scope, steps, false);
  const counts: PurgeCounts = {};
  for (const job of jobs) {
    const table = job.meta.tableName ?? job.meta.className;
    counts[table] =
      (counts[table] ?? 0) +
      (await managerFor(job).count(job.meta.class, {
        [job.step.property]: job.value
      } as never));
  }
  return counts;
}
