import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

/**
 * One public demo sandbox: a visitor's private pair of clinics and its three
 * sign-ins (see domain/services/demoSandbox.service.ts).
 *
 * The row outlives the sandbox. Once the sweep has deleted the sandbox's
 * data everywhere, it stays as a record that these organization and user ids
 * were a throwaway sandbox, with when it was purged and how many rows went
 * from each service. The audit trails are append-only and keep their rows
 * for sandboxes too, so this is how a reader tells those rows from a real
 * clinic's. It holds no personal data: the visitor's network address is
 * only ever stored as a keyed digest, and that is cleared at the purge.
 */
export const DemoSandbox = defineComplianceEntity({
  name: 'DemoSandbox',
  // Kept as long as the audit rows it explains (six years).
  retention: {
    duration: RetentionDuration.years(6),
    action: 'delete'
  },
  indexes: [
    { properties: ['status', 'expiresAt'] },
    { properties: ['clientKey', 'createdAt'] },
    // The hourly creation limit counts every sandbox started in the last
    // hour; the cap and the sweep read live, creating or ended sandboxes
    // oldest first.
    { properties: ['createdAt'] },
    { properties: ['status', 'createdAt'] },
    // The purge reads ended sandboxes in the order they ended.
    { properties: ['status', 'endedAt'] }
  ],
  properties: {
    ...sqlBaseProperties,
    // creating, live, ended (signed out, data still there) or purged.
    status: fp.string().compliance('none'),
    expiresAt: fp.datetime().compliance('none'),
    // Why it ended: expired, evicted (the cap was reached) or failed.
    endedAt: fp.datetime().nullable().compliance('none'),
    endReason: fp.string().nullable().compliance('none'),
    // The two clinics (IAM organizations) and three sign-ins it owns. Filled
    // in as they are created, so a sandbox that failed halfway is still
    // cleaned up completely.
    mapleOrganizationId: fp.string().nullable().index().compliance('none'),
    harborOrganizationId: fp.string().nullable().index().compliance('none'),
    mapleUserId: fp.string().nullable().index().compliance('none'),
    harborUserId: fp.string().nullable().index().compliance('none'),
    bothUserId: fp.string().nullable().index().compliance('none'),
    // HMAC-SHA256 (HMAC_SECRET_KEY) of the visitor's network address, for the
    // per-visitor creation limit. Cleared when the sandbox is purged.
    clientKey: fp.string().nullable().compliance('none'),
    purgedAt: fp.datetime().nullable().compliance('none'),
    // Rows deleted, per service and table.
    purgeReport: fp
      .json<Record<string, Record<string, number>>>()
      .nullable()
      .compliance('none')
  }
});

export type DemoSandbox = InferEntity<typeof DemoSandbox>;
