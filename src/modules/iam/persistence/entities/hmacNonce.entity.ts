import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

// One nonce of a signed (HMAC) internal request, claimed by whichever IAM
// instance saw it first, so a captured request cannot be replayed on another
// instance. Rows past expiresAt can be claimed again and are pruned.
export const HmacNonce = defineComplianceEntity({
  name: 'HmacNonce',
  properties: {
    ...sqlBaseProperties,
    nonceKey: fp.string().unique().compliance('none'),
    expiresAt: fp.datetime().index().compliance('none')
  }
});

export type HmacNonce = InferEntity<typeof HmacNonce>;
