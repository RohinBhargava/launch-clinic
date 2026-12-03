import type {
  MetricsDefinition,
  OpenTelemetryCollector
} from '@forklaunch/core/http';
import type { EntityManager } from '@mikro-orm/core';
import {
  array,
  forklaunchRouter,
  handlers,
  number,
  record,
  schemaValidator,
  string
} from '../registrations';
import { SANDBOX_ROUTER_BASE } from './sandbox.constants';
import { purgeSandboxAiUsage, SANDBOX_SHARED_TENANT } from './aiAllowance';
import { purgeRows, type PurgeCounts } from './tenantPurge';

/** What the sweep sends every service for one sandbox. */
export const SandboxPurgeRequestSchema = {
  sandboxId: string,
  organizationIds: array(string),
  userIds: array(string)
};

export type SandboxPurgeRequest = {
  sandboxId: string;
  organizationIds: string[];
  userIds: string[];
};

/** Rows deleted, per table. */
export const SandboxPurgeResponseSchema = {
  service: string,
  rows: record(string, number)
};

/**
 * `POST /internal/demo-sandbox/purge` for one service: deletes every row of
 * one sandbox's clinics (each table with an `organizationId`, found from the
 * ORM's metadata), the sandbox's AI allowance counts (purgeSandboxAiUsage)
 * plus whatever `extra` deletes, and answers with the row
 * counts. Only the visits service's sweep calls it, with the key services use
 * between themselves. It never deletes audit rows (see tenantPurge.ts).
 */
export function createSandboxPurgeRouter<
  Metrics extends MetricsDefinition
>(options: {
  service: string;
  /**
   * An entity manager bound to one clinic, from the service's own DI factory
   * (`scopedResolver(tokens.EntityManager)({ context: { tenantId } })`).
   */
  entityManagerFor: (organizationId: string) => EntityManager;
  hmacSecretKey: string;
  openTelemetryCollector: OpenTelemetryCollector<Metrics>;
  /** Rows that do not carry the clinic, found some other way (by user id). */
  extra?: (request: SandboxPurgeRequest) => Promise<PurgeCounts>;
}) {
  const purge = handlers.post(
    schemaValidator,
    '/purge',
    {
      name: 'Purge Demo Sandbox',
      access: 'internal',
      summary:
        "Deletes one ended demo sandbox's rows from this service (never audit rows); called by the sandbox sweep",
      auth: { hmac: { secretKeys: { default: options.hmacSecretKey } } },
      body: SandboxPurgeRequestSchema,
      responses: { 200: SandboxPurgeResponseSchema }
    },
    async (req, res) => {
      const request = req.body as SandboxPurgeRequest;
      const rows: PurgeCounts = {
        ...(options.extra ? await options.extra(request) : {}),
        // The sandbox's AI allowance counts, where this service keeps them.
        ...(await purgeSandboxAiUsage(
          options.entityManagerFor(SANDBOX_SHARED_TENANT),
          request.sandboxId
        ))
      };
      const byClinic = await purgeRows(
        { forTenant: options.entityManagerFor },
        [
          {
            property: 'organizationId',
            values: request.organizationIds,
            tenant: true
          }
        ]
      );
      for (const [table, count] of Object.entries(byClinic))
        rows[table] = (rows[table] ?? 0) + count;
      options.openTelemetryCollector.info('Demo sandbox purged', {
        sandboxId: request.sandboxId,
        service: options.service,
        rows: Object.values(rows).reduce((sum, count) => sum + count, 0)
      });
      res.status(200).json({ service: options.service, rows });
    }
  );

  const router = forklaunchRouter(
    SANDBOX_ROUTER_BASE,
    schemaValidator,
    options.openTelemetryCollector
  );
  router.post('/purge', purge);
  return router;
}
