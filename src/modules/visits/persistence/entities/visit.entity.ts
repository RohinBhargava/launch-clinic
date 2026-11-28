import { defineComplianceEntity, fp } from '@forklaunch/core/persistence';
import type { InferEntity } from '@mikro-orm/core';
import { sqlBaseProperties } from '@launch-clinic/core';
import { VisitStatus } from '../../domain/enum/visitStatus.enum';
import { VisitType } from '../../domain/enum/visitType.enum';
import type { VisitCode } from '../../domain/types/visits.types';
import { Patient } from './patient.entity';

export const Visit = defineComplianceEntity({
  name: 'Visit',
  properties: {
    ...sqlBaseProperties,
    // The tenant wall, as on Patient.
    organizationId: fp.string().index().compliance('none'),
    patient: () => fp.manyToOne(Patient),
    scheduledAt: fp.datetime().index().compliance('none'),
    visitType: fp.enum(() => VisitType).compliance('none'),
    durationMinutes: fp.integer().compliance('none'),
    status: fp.enum(() => VisitStatus).compliance('none'),
    // Health information: encrypted at rest, masked until `.deanon` is read.
    reason: fp.string().compliance('phi'),
    clinicianNote: fp.string().nullable().compliance('phi'),
    summary: fp.string().nullable().compliance('phi'),
    // Suggested medical codes for the visit, from the coding service.
    codes: fp.json<VisitCode[]>().nullable().compliance('phi'),
    estimateCents: fp.integer().nullable().compliance('none'),
    reminderSentAt: fp.datetime().nullable().compliance('none')
  }
});

export type Visit = InferEntity<typeof Visit>;
