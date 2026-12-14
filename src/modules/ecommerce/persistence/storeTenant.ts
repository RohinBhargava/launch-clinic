import {
  fp,
  getBoundTenantId,
  TENANT_FILTER_NAME
} from '@forklaunch/core/persistence';
import { STORE_ENCRYPTION_TENANT } from '../domain/utils/storeEncryptionTenant.util';

/**
 * The tenant a shop row belongs to: the tenant its encrypted columns were
 * sealed under when it was created (the store's own tenant unless a caller
 * bound another). Required on every shop row that holds a customer's data,
 * so the tenant filter scopes every read of them and their unique keys are
 * unique per tenant.
 */
export const storeTenantColumn = () =>
  fp
    .string()
    .default(STORE_ENCRYPTION_TENANT)
    .onCreate(() => getBoundTenantId() || STORE_ENCRYPTION_TENANT)
    .index()
    .compliance('none');

/**
 * The tenant a new shop row is written under: the tenant the entity manager
 * is bound to (the service's factory binds the store's own unless a caller
 * named another).
 */
export function storeTenantOf(em: {
  getFilterParams(name: string): unknown;
}): string {
  const params = em.getFilterParams(TENANT_FILTER_NAME) as
    | { tenantId?: string }
    | undefined;
  return params?.tenantId || STORE_ENCRYPTION_TENANT;
}
