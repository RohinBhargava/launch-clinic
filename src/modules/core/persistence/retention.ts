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
    return super.enforce({ ...options, tenantIds });
  }
}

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
  }
): Promise<void> {
  const exit = options.exit ?? ((code: number) => process.exit(code));
  let code = 1;
  try {
    await runMigrationsWithLock(orm as never, {
      lockName: `${options.service}:retention`,
      run: () =>
        runRetentionEnforcement(service, otel, {
          timeoutMs: options.timeoutMs,
          exit: (result) => {
            // A hung run is stopped where it stands; otherwise the lock is
            // released by the commit before the process exits.
            if (result === TIMED_OUT) exit(result);
            code = result;
          }
        })
    });
  } catch (error) {
    otel.error('[RetentionEnforcement] Run failed', {
      service: options.service,
      'error.message': error instanceof Error ? error.message : String(error),
      'error.stack': error instanceof Error ? error.stack : undefined
    });
    code = 1;
  } finally {
    await orm.close().catch((error: unknown) =>
      otel.warn('[RetentionEnforcement] Close failed', {
        service: options.service,
        'error.message': error instanceof Error ? error.message : String(error)
      })
    );
    exit(code);
  }
}
