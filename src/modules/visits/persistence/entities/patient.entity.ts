import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';

export const Patient = defineComplianceEntity({
  name: 'Patient',
  properties: {
    ...sqlBaseProperties,
    // The tenant wall: the framework's tenant filter scopes every query on an
    // entity that has `organizationId` to the signed-in user's organization.
    organizationId: fp.string().index().compliance('none'),
    // pii and phi fields are encrypted at rest with the clinic's own key. They
    // load masked: `.anon` is a de-identified value, `.deanon` is the real one
    // and every `.deanon` read is reported.
    name: fp.string().compliance('pii'),
    email: fp.string().compliance('pii'),
    phone: fp.string().compliance('pii', { anon: 'last4' }),
    dateOfBirth: fp.datetime().compliance('phi'),
    notes: fp.string().nullable().compliance('phi')
  }
});

export type Patient = InferEntity<typeof Patient>;
