import { wrapEmWithTenantContext } from '@forklaunch/core/persistence';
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
  /** Bind each value as the tenant (organization ids). */
  tenant?: boolean;
  /** Only these entities (class names); every entity with the property when left out. */
  only?: string[];
};

export type PurgeCounts = Record<string, number>;

const metadataOf = (em: EntityManager): EntityMetadata[] =>
  [...em.getMetadata().getAll().values()].filter(
    (meta) => !meta.abstract && !meta.embeddable && !meta.virtual && !meta.view
  );

/**
 * Deletes a sandbox's rows from this service's database and returns how many
 * rows went from each table.
 *
 * It finds the tables from the ORM's own metadata, so a table added later
 * with an `organizationId` is purged too without anyone remembering to list
 * it. Rows are deleted per organization through an entity manager bound to
 * that organization (the framework's tenant context), so the purge stays
 * inside the sandbox's own clinics.
 *
 * Tables are emptied in whatever order the foreign keys allow: a delete a
 * foreign key refuses is tried again after the others. Audit tables are
 * skipped (see isAuditEntity). Running it twice is harmless.
 */
export async function purgeRows(
  em: EntityManager,
  steps: PurgeStep[],
  options: { maxPasses?: number } = {}
): Promise<PurgeCounts> {
  const metas = metadataOf(em).filter((meta) => !isAuditEntity(meta));
  type Job = { meta: EntityMetadata; step: PurgeStep; value: string };
  let pending: Job[] = [];
  for (const step of steps) {
    const values = [...new Set(step.values.filter(Boolean))];
    for (const meta of metas) {
      if (!meta.properties[step.property as never]) continue;
      if (step.only && !step.only.includes(meta.className)) continue;
      for (const value of values) pending.push({ meta, step, value });
    }
  }

  const counts: PurgeCounts = {};
  const maxPasses = options.maxPasses ?? 6;
  for (let pass = 0; pending.length && pass < maxPasses; pass++) {
    const refused: Job[] = [];
    let lastError: unknown;
    for (const job of pending) {
      const scoped = job.step.tenant
        ? (wrapEmWithTenantContext(em.fork(), job.value) as EntityManager)
        : em.fork();
      try {
        const deleted = await scoped.nativeDelete(job.meta.class, {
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

/** Rows still there for these values, per table, for checks and tests. */
export async function countRows(
  em: EntityManager,
  steps: PurgeStep[]
): Promise<PurgeCounts> {
  const counts: PurgeCounts = {};
  for (const meta of metadataOf(em)) {
    for (const step of steps) {
      if (!meta.properties[step.property as never]) continue;
      if (step.only && !step.only.includes(meta.className)) continue;
      const table = meta.tableName ?? meta.className;
      for (const value of new Set(step.values.filter(Boolean))) {
        const scoped = step.tenant
          ? (wrapEmWithTenantContext(em.fork(), value) as EntityManager)
          : em.fork();
        counts[table] =
          (counts[table] ?? 0) +
          (await scoped.count(meta.class, {
            [step.property]: value
          } as never));
      }
    }
  }
  return counts;
}
