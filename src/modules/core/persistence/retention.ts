import {
  type AnyMikroORM,
  createTenantFilterDef,
  getAllRetentionPolicies,
  getBoundTenantId,
  runMigrationsWithLock,
  TENANT_FILTER_NAME
} from '@forklaunch/core/persistence';
import {
  RetentionService,
  runRetentionEnforcement,
  type EnforcementOptions,
  type EnforcementResult
} from '@forklaunch/core/services';
import type { MetricsDefinition } from '@forklaunch/core/http';
import type { OpenTelemetryCollector } from '@forklaunch/core/http';
import type { EntityManager, MetadataStorage } from '@mikro-orm/core';
import type { EntityManager as SqlEntityManager } from '@mikro-orm/postgresql';

/** Where a service's retained rows are encrypted. */
export type RetentionTenants =
  /**
   * Every row is sealed under one fixed context (IAM's identity service, the
   * shop's store context). One pass, under that context.
   */
  | { kind: 'fixed'; tenantIds: readonly string[] }
  /**
   * Rows are sealed under their own organization. One pass per organization
   * that holds retained rows, each pass seeing only that organization's rows,
   * so every row is read under the key it was written with.
   */
  | { kind: 'organization' };

type RetentionOrm = {
  em: Pick<EntityManager, 'fork'>;
  getMetadata(): MetadataStorage;
};

/**
 * The organizations that own rows of any entity with a retention policy:
 * the distinct, plaintext `organizationId` of each such table (no encrypted
 * column is read).
 */
export async function organizationsWithRetainedRows(
  orm: RetentionOrm
): Promise<string[]> {
  const retained = new Set(getAllRetentionPolicies().keys());
  const found = new Set<string>();
  for (const meta of orm.getMetadata().getAll().values()) {
    if (!retained.has(meta.className)) continue;
    if (!meta.properties['organizationId']) continue;
    const em = orm.em.fork() as unknown as SqlEntityManager;
    const rows = (await em
      .createQueryBuilder(meta.class)
      .select('organizationId', true)
      .where({ organizationId: { $ne: null } })
      .execute('all')) as Array<{ organizationId?: string | null }>;
    for (const row of rows)
      if (row.organizationId) found.add(row.organizationId);
  }
  return [...found].sort();
}

/**
 * The framework's RetentionService, run once per tenant.
 *
 * Retained rows hold columns encrypted under their row's tenant, and the
 * framework's runner calls `enforce()` without tenants, so on its own every
 * pass hydrates rows under no key and counts them as errors: nothing past its
 * retention period would ever be deleted. This service names the tenants
 * itself. For per-organization data, each pass also scopes its reads to the
 * organization whose key is bound (the tenant filter), so a row is only ever
 * read under the key it was written with.
 */
export class TenantRetentionService<
  M extends MetricsDefinition = MetricsDefinition
> extends RetentionService<M> {
  constructor(
    orm: RetentionOrm,
    otel: OpenTelemetryCollector<M>,
    private readonly tenants: RetentionTenants,
    private readonly scope: RetentionScope = {},
    private readonly listOrganizations: (
      orm: RetentionOrm
    ) => Promise<string[]> = organizationsWithRetainedRows
  ) {
    super(
      tenants.kind === 'organization' ? scopedToBoundTenant(orm) : orm,
      otel
    );
    this.rootOrm = orm;
  }

  private readonly rootOrm: RetentionOrm;

  async tenantIds(): Promise<readonly string[]> {
    return this.tenants.kind === 'fixed'
      ? this.tenants.tenantIds
      : this.listOrganizations(this.rootOrm);
  }

  override async enforce(
    options?: EnforcementOptions
  ): Promise<EnforcementResult> {
    // The base class calls back into enforce() once per tenant with
    // `tenantIds` set (or explicitly cleared inside a bound context).
    if (options && 'tenantIds' in options) return super.enforce(options);
    const entities = this.entities(options?.entities);
    const tenantIds = await this.tenantIds();
    if (tenantIds.length === 0) {
      return {
        processed: 0,
        deleted: 0,
        anonymized: 0,
        errors: 0,
        byEntity: {},
        durationMs: 0
      };
    }
    return super.enforce({ ...options, entities, tenantIds });
  }

  /** The entities this service enforces: `only`, or every policy but `except`. */
  private entities(requested?: string[]): string[] {
    const all = [...getAllRetentionPolicies().keys()];
    return (requested ?? this.scope.only ?? all).filter(
      (name) =>
        all.includes(name) &&
        (!this.scope.only || this.scope.only.includes(name)) &&
        !(this.scope.except ?? []).includes(name)
    );
  }
}

/**
 * Which retained entities a retention service enforces. Audit tables refuse
 * every delete from the application's own database login, so their
 * retention is enforced by a separate service connected as the archiver
 * login (`only`), and the application's service leaves them out (`except`).
 */
export type RetentionScope = { only?: string[]; except?: string[] };

/**
 * An ORM whose forks see only the rows of the tenant whose encryption context
 * is bound when the fork is made.
 */
function scopedToBoundTenant(orm: RetentionOrm): RetentionOrm {
  const filter = createTenantFilterDef();
  return {
    getMetadata: () => orm.getMetadata(),
    em: {
      fork: (...args: Parameters<EntityManager['fork']>) => {
        const em = orm.em.fork(...args) as EntityManager;
        em.addFilter(filter);
        const tenantId = getBoundTenantId();
        if (tenantId) em.setFilterParams(TENANT_FILTER_NAME, { tenantId });
        return em;
      }
    } as unknown as RetentionOrm['em']
  } as RetentionOrm;
}

/** The framework runner's exit code when a run hits its time limit. */
const TIMED_OUT = 2;

/**
 * Runs one retention pass for a service, at most one at a time per service:
 * a run that starts while another is still going waits on a Postgres advisory
 * lock (released when the holder's session ends, so a crashed run cannot leave
 * it behind) and then runs against what is left. The process always exits:
 * 0 when every entity was enforced, 1 on errors, 2 on the time limit.
 */
export async function runScheduledRetention<M extends MetricsDefinition>(
  orm: AnyMikroORM,
  service: RetentionService<M>,
  otel: OpenTelemetryCollector<M>,
  options: {
    service: string;
    timeoutMs?: number;
    exit?: (code: number) => void;
    /**
     * Audit-table retention, run as the archiver database login: the only
     * login the audit tables' triggers let delete a row (and only once it is
     * past its retention period). Left out when that login is not configured;
     * the rows then stay.
     */
    archive?: { orm: AnyMikroORM; service: RetentionService<M> };
  }
): Promise<void> {
  const exit = options.exit ?? ((code: number) => process.exit(code));
  let code = 1;
  try {
    await runMigrationsWithLock(orm as never, {
      lockName: `${options.service}:retention`,
      run: async () => {
        const pass = (one: RetentionService<M>) =>
          runRetentionEnforcement(one, otel, {
            timeoutMs: options.timeoutMs,
            exit: (result) => {
              // A hung run is stopped where it stands; otherwise the lock is
              // released by the commit before the process exits.
              if (result === TIMED_OUT) exit(result);
              code = Math.max(code === -1 ? 0 : code, result);
            }
          });
        code = -1;
        await pass(service);
        if (options.archive) await pass(options.archive.service);
        else
          otel.info('[RetentionEnforcement] No archiver login; audit tables kept', {
            service: options.service
          });
      }
    });
  } catch (error) {
    otel.error('[RetentionEnforcement] Run failed', {
      service: options.service,
      'error.message': error instanceof Error ? error.message : String(error),
      'error.stack': error instanceof Error ? error.stack : undefined
    });
    code = 1;
  } finally {
    if (code === -1) code = 1;
    const closeFailed = (error: unknown) =>
      otel.warn('[RetentionEnforcement] Close failed', {
        service: options.service,
        'error.message': error instanceof Error ? error.message : String(error),
        'error.stack': error instanceof Error ? error.stack : undefined
      });
    if (options.archive) await options.archive.orm.close().catch(closeFailed);
    await orm.close().catch(closeFailed);
    exit(code);
  }
}

/** The audit tables' archiver login, when the deployment configures one. */
export function archiverCredentials(
  env: Record<string, string | undefined> = process.env
): { user: string; password: string } | undefined {
  const user = env.PHI_AUDIT_ARCHIVER_DB_USER;
  const password = env.PHI_AUDIT_ARCHIVER_DB_PASSWORD;
  return user && password ? { user, password } : undefined;
}
