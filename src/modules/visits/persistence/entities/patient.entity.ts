import {
  defineComplianceEntity,
  fp,
  RetentionDuration
} from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { visitsBaseProperties } from '../visitsBaseProperties';

export const Patient = defineComplianceEntity({
  name: 'Patient',
  // Seven years from registration; a patient whose visits are still kept is
  // not deleted (the visit's foreign key holds it).
  retention: {
    duration: RetentionDuration.years(7),
    action: 'delete'
  },
  // The patient list pages through a clinic's patients in creation order.
  indexes: [
    { properties: ['organizationId', 'createdAt'] },
    // The patient list's (createdAt, id) order and keyset paging.
    { properties: ['organizationId', 'createdAt', 'id'] }
  ],
  // A retried registration with the same Idempotency-Key returns the first patient.
  uniques: [{ properties: ['organizationId', 'idempotencyKey'] }],
  properties: {
    ...visitsBaseProperties,
    // The tenant wall: the framework's tenant filter scopes every query on an
    // entity that has `organizationId` to the signed-in user's organization.
    organizationId: fp.string().index().compliance('none'),
    idempotencyKey: fp.string().nullable().compliance('none'),
    // pii and phi fields are encrypted at rest with the clinic's own key. They
    // load masked: `.anon` is a de-identified value, `.deanon` is the real one
    // and every `.deanon` read is reported.
    name: fp.string().compliance('pii'),
    email: fp.string().compliance('pii'),
    phone: fp.string().compliance('pii', { anon: 'last4' }),
    dateOfBirth: fp.datetime().compliance('phi'),
    notes: fp.string().nullable().compliance('phi'),
    // Appointment reminders are optional processing: sent only on the
    // channels the patient agreed to, recorded with when and how the choice
    // was given.
    emailReminders: fp.boolean().default(false).compliance('none'),
    smsReminders: fp.boolean().default(false).compliance('none'),
    remindersConsentAt: fp.datetime().nullable().compliance('none'),
    remindersConsentSource: fp.string().nullable().compliance('none')
  }
});

export type Patient = InferEntity<typeof Patient>;
