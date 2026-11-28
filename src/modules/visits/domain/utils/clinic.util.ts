import { EntityManager } from '@mikro-orm/core';
import { Clinic } from '../../persistence/entities';

export const DEFAULT_CLINIC = { name: 'Your clinic', timezone: 'UTC' };

// The entity manager is bound to one organization, so the tenant filter leaves
// at most that organization's clinic row.
export async function loadClinic(
  em: EntityManager
): Promise<{ name: string; timezone: string; configured: boolean }> {
  const clinic = await em.findOne(Clinic, {});
  return clinic
    ? { name: clinic.name, timezone: clinic.timezone, configured: true }
    : { ...DEFAULT_CLINIC, configured: false };
}
