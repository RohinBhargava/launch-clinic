import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';
import { User } from './user.entity';

/**
 * Better Auth's two-factor plugin: one TOTP secret and backup-code set per user.
 * Turning two-factor off deletes the row at once; closing the account stamps
 * `deletedAt`, and the row is deleted 30 days later with the user.
 */
export const TwoFactor = defineComplianceEntity({
  name: 'TwoFactor',
  retention: {
    duration: RetentionDuration.days(30),
    action: 'delete',
    from: 'deletedAt'
  },
  properties: {
    ...sqlBaseProperties,
    // Null marks legacy ciphertext; never guess a new owner key for old rows.
    encryptionPolicy: fp.string().nullable().compliance('none'),
    // Deleting the user (retention, erasure) takes its second factor with it.
    user: () => fp.manyToOne(User).deleteRule('cascade').index(),
    secret: fp.string().compliance('pci'),
    backupCodes: fp.string().compliance('pci'),
    verified: fp.boolean().nullable().default(true).compliance('none'),
    failedVerificationCount: fp
      .integer()
      .nullable()
      .default(0)
      .compliance('none'),
    lockedUntil: fp.datetime().nullable().compliance('none'),
    // When the owner's account was closed; null while it is open.
    deletedAt: fp.datetime().nullable().compliance('none')
  }
});

export type TwoFactor = InferEntity<typeof TwoFactor>;
