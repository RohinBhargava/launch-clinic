import { createSandboxPurgeRouter } from '@launch-clinic/core';
import type { EntityManager } from '@mikro-orm/core';
import { ci, tokens } from '../../bootstrapper';
import { purgeSandboxShoppers } from '../../domain/services/demoSandboxShop.service';

const orm = ci.resolve(tokens.Orm);

// POST /internal/demo-sandbox/purge: deletes one ended demo sandbox's carts,
// orders and payment records (the shop keys them by the shopper's user id,
// not the clinic), plus any row with an organizationId. Never audit rows.
// Called only by the sandbox sweep in the visits service.
export const demoSandboxRouter = createSandboxPurgeRouter({
  service: 'ecommerce',
  entityManager: () => orm.em.fork() as EntityManager,
  hmacSecretKey: ci.resolve(tokens.HMAC_SECRET_KEY),
  openTelemetryCollector: ci.resolve(tokens.OtelCollector),
  extra: (em, request) => purgeSandboxShoppers(em, request.userIds)
});
