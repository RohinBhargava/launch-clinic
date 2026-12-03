import { createSandboxPurgeRouter } from '@launch-clinic/core';
import type { EntityManager } from '@mikro-orm/core';
import { ci, tokens } from '../../bootstrapper';

// The service's own factory, which binds the clinic it is given.
const entityManagerFactory = ci.scopedResolver(tokens.EntityMgr);

// POST /internal/demo-sandbox/purge: deletes one ended demo sandbox's rows
// from this service (every table with an organizationId; never audit rows),
// each clinic through an entity manager bound to it. Called only by the
// sandbox sweep in the visits service.
export const demoSandboxRouter = createSandboxPurgeRouter({
  service: 'assistant',
  entityManagerFor: (organizationId) =>
    entityManagerFactory({
      context: { tenantId: organizationId }
    }) as EntityManager,
  hmacSecretKey: ci.resolve(tokens.HMAC_SECRET_KEY),
  openTelemetryCollector: ci.resolve(tokens.OtelCollector)
});
