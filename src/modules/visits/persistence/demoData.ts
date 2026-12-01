import { wrapEmWithTenantContext } from '@forklaunch/core/persistence';
import { EntityManager } from '@mikro-orm/core';
import { VisitStatus } from '../domain/enum/visitStatus.enum';
import { Clinic, Patient, Visit } from './entities';
import type { SeedClinic } from './seed.data';

export interface DemoDataResult {
  patientsCreated: number;
  patientsRemoved: number;
  visitsCreated: number;
  visitsRemoved: number;
  visitsRestored: number;
}

// Writes the sample clinics. Each clinic is written through an entity manager
// bound to that clinic, so its protected fields are encrypted with that
// clinic's key and nothing outside the clinic can be touched.
//
// Safe to run again. There are two strengths:
//
// - seed (`restore: false`): a row that is already there is left as it is,
//   with one exception. A sample visit that is still scheduled is moved to
//   its time relative to today (and its reminder mark cleared), so the demo
//   always has visits today and tomorrow. Visits someone completed or
//   cancelled keep their dates, and patients and visits someone added stay.
//
// - reset (`restore: true`): the clinic is put back exactly as listed. Every
//   sample patient and visit gets its original values again, the clinic's
//   name and time zone are restored, and patients and visits that are not in
//   the sample are deleted.
export async function applyDemoData(
  em: EntityManager,
  clinics: SeedClinic[],
  options: { restore: boolean }
): Promise<DemoDataResult> {
  const result: DemoDataResult = {
    patientsCreated: 0,
    patientsRemoved: 0,
    visitsCreated: 0,
    visitsRemoved: 0,
    visitsRestored: 0
  };
  for (const clinic of clinics) {
    const { organizationId } = clinic;
    const clinicEm = wrapEmWithTenantContext(
      em.fork(),
      organizationId
    ) as EntityManager;
    const patientIds = clinic.patients.map((patient) => patient.id);
    const visitIds = clinic.visits.map((visit) => visit.id);

    if (options.restore) {
      // Visits first: each one points at a patient.
      result.visitsRemoved += await clinicEm.nativeDelete(Visit, {
        organizationId,
        id: { $nin: visitIds }
      });
      result.patientsRemoved += await clinicEm.nativeDelete(Patient, {
        organizationId,
        id: { $nin: patientIds }
      });
    }

    // The clinic may have saved its own name and time zone already.
    const profile = await clinicEm.findOne(Clinic, { organizationId });
    if (!profile)
      clinicEm.create(Clinic, {
        organizationId,
        name: clinic.name,
        timezone: clinic.timezone
      });
    else if (options.restore)
      clinicEm.assign(profile, {
        name: clinic.name,
        timezone: clinic.timezone
      });

    const knownPatients = new Map(
      (
        await clinicEm.find(
          Patient,
          { id: { $in: patientIds } },
          // A seed reads back only the id: the protected columns stay untouched.
          options.restore ? {} : { fields: ['id'] }
        )
      ).map((patient) => [patient.id, patient])
    );
    // The sample patients are made up and their addresses cannot receive
    // mail or texts (example.com, 555-01xx), so both reminder channels are on.
    const demoConsent = {
      emailReminders: true,
      smsReminders: true,
      remindersConsentAt: new Date(),
      remindersConsentSource: 'demo data'
    };
    for (const patient of clinic.patients) {
      const known = knownPatients.get(patient.id);
      if (!known) {
        clinicEm.create(Patient, { ...patient, ...demoConsent, organizationId });
        result.patientsCreated++;
      } else if (options.restore) {
        const { id: _id, ...values } = patient;
        clinicEm.assign(known, { ...values, ...demoConsent });
      }
    }

    const knownVisits = new Map(
      (
        await clinicEm.find(
          Visit,
          { id: { $in: visitIds } },
          options.restore ? {} : { fields: ['id', 'status'] }
        )
      ).map((visit) => [visit.id, visit])
    );
    for (const { patientId, ...visit } of clinic.visits) {
      if (!patientIds.includes(patientId))
        throw new Error(`Seed visit ${visit.id} has no patient`);
      const known = knownVisits.get(visit.id);
      if (!known) {
        clinicEm.create(Visit, {
          ...visit,
          organizationId,
          patient: clinicEm.getReference(Patient, patientId)
        });
        result.visitsCreated++;
      } else if (options.restore) {
        const { id: _id, ...values } = visit;
        clinicEm.assign(known, {
          ...values,
          patient: clinicEm.getReference(Patient, patientId),
          clinicianNote: visit.clinicianNote ?? null,
          codes: visit.codes ?? null,
          summary: visit.summary ?? null,
          estimateCents: visit.estimateCents ?? null,
          reminderSentAt: visit.reminderSentAt ?? null
        });
        result.visitsRestored++;
      } else if (
        known.status === VisitStatus.SCHEDULED &&
        visit.status === VisitStatus.SCHEDULED
      ) {
        clinicEm.assign(known, {
          scheduledAt: visit.scheduledAt,
          reminderSentAt: null
        });
      }
    }
    await clinicEm.flush();
  }
  return result;
}
