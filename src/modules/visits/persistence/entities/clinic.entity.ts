import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { visitsBaseProperties } from '../visitsBaseProperties';

// A clinic is an IAM organization. This row holds what reminders need to say
// about it: its public name and the time zone its visit times are shown in.
export const Clinic = defineComplianceEntity({
  name: 'Clinic',
  properties: {
    ...visitsBaseProperties,
    // The tenant wall: the framework's tenant filter scopes every query on an
    // entity that has `organizationId` to the signed-in user's organization.
    organizationId: fp.string().unique().compliance('none'),
    name: fp.string().compliance('none'),
    timezone: fp.string().compliance('none')
  }
});

export type Clinic = InferEntity<typeof Clinic>;
