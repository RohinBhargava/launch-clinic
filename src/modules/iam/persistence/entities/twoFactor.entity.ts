import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';
import { User } from './user.entity';

/** Better Auth's two-factor plugin: one TOTP secret and backup-code set per user. */
export const TwoFactor = defineComplianceEntity({
  name: 'TwoFactor',
  properties: {
    ...sqlBaseProperties,
    // Null marks legacy ciphertext; never guess a new owner key for old rows.
    encryptionPolicy: fp.string().nullable().compliance('none'),
    user: () => fp.manyToOne(User).index(),
    secret: fp.string().compliance('pci'),
    backupCodes: fp.string().compliance('pci'),
    verified: fp.boolean().nullable().default(true).compliance('none'),
    failedVerificationCount: fp
      .integer()
      .nullable()
      .default(0)
      .compliance('none'),
    lockedUntil: fp.datetime().nullable().compliance('none')
  }
});

export type TwoFactor = InferEntity<typeof TwoFactor>;
