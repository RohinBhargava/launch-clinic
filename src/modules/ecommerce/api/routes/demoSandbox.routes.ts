import { createSandboxPurgeRouter } from '@launch-clinic/core';
import type { EntityManager } from '@mikro-orm/core';
import { ci, tokens } from '../../bootstrapper';
import { purgeSandboxShoppers } from '../../domain/services/demoSandboxShop.service';
import { STORE_ENCRYPTION_TENANT } from '../../domain/utils/storeEncryptionTenant.util';

// The service's own factory, which binds the tenant it is given.
const entityManagerFactory = ci.scopedResolver(tokens.EntityManager);

// POST /internal/demo-sandbox/purge: deletes one ended demo sandbox's carts,
// orders and payment records (the shop keys them by the shopper's user id,
// under the store's own encryption tenant), plus any row with an
// organizationId, bound to that clinic. Never audit rows. Called only by the
// sandbox sweep in the visits service.
export const demoSandboxRouter = createSandboxPurgeRouter({
  service: 'ecommerce',
  entityManagerFor: (organizationId) =>
    entityManagerFactory({
      context: { tenantId: organizationId }
    }) as EntityManager,
  hmacSecretKey: ci.resolve(tokens.HMAC_SECRET_KEY),
  openTelemetryCollector: ci.resolve(tokens.OtelCollector),
  extra: (request) =>
    purgeSandboxShoppers(
      entityManagerFactory({
        context: { tenantId: STORE_ENCRYPTION_TENANT }
      }) as EntityManager,
      request.userIds
    )
});
