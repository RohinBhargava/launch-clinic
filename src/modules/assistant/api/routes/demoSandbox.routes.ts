import { createSandboxPurgeRouter } from '@launch-clinic/core';
import type { EntityManager } from '@mikro-orm/core';
import { ci, tokens } from '../../bootstrapper';

const orm = ci.resolve(tokens.Orm);

// POST /internal/demo-sandbox/purge: deletes one ended demo sandbox's rows
// from this service (every table with an organizationId; never audit rows).
// Called only by the sandbox sweep in the visits service.
export const demoSandboxRouter = createSandboxPurgeRouter({
  service: 'assistant',
  // Unbound: the purge binds each sandbox clinic as the tenant itself.
  entityManager: () => orm.em.fork() as EntityManager,
  hmacSecretKey: ci.resolve(tokens.HMAC_SECRET_KEY),
  openTelemetryCollector: ci.resolve(tokens.OtelCollector)
});
