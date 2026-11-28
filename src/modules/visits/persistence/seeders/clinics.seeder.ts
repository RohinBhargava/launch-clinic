import { wrapEmWithTenantContext } from '@forklaunch/core/persistence';
import { EntityManager } from '@mikro-orm/core';
import { Seeder } from '@mikro-orm/seeder';
import { VisitStatus } from '../../domain/enum/visitStatus.enum';
import { seedClinics } from '../seed.data';
import { Clinic, Patient, Visit } from '../entities';

// Seeds two clinics, each with its own patients and visits. Each clinic is
// written through an entity manager bound to that clinic, so its protected
// fields are encrypted with that clinic's key.
//
// Safe to run again: a row that is already there is left as it is, with one
// exception. A sample visit that is still scheduled is moved to its time
// relative to today (and its reminder mark cleared), so the demo always has
// visits today and tomorrow. Visits the user completed or cancelled keep
// their dates.
export class ClinicsSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    for (const clinic of seedClinics) {
      const { organizationId } = clinic;
      const clinicEm = wrapEmWithTenantContext(em.fork(), organizationId);

      // The clinic may have saved its own name and time zone already.
      const profile = await clinicEm.findOne(
        Clinic,
        { organizationId },
        { fields: ['id'] }
      );
      if (!profile)
        clinicEm.create(Clinic, {
          organizationId,
          name: clinic.name,
          timezone: clinic.timezone
        });

      // Only the id is read back: the protected columns stay untouched.
      const knownPatients = new Set(
        (
          await clinicEm.find(
            Patient,
            { id: { $in: clinic.patients.map((patient) => patient.id) } },
            { fields: ['id'] }
          )
        ).map((patient) => patient.id)
      );
      for (const patient of clinic.patients) {
        if (!knownPatients.has(patient.id))
          clinicEm.create(Patient, { ...patient, organizationId });
      }

      const knownVisits = new Map(
        (
          await clinicEm.find(
            Visit,
            { id: { $in: clinic.visits.map((visit) => visit.id) } },
            { fields: ['id', 'status'] }
          )
        ).map((visit) => [visit.id, visit])
      );
      for (const { patientId, ...visit } of clinic.visits) {
        if (!clinic.patients.some((patient) => patient.id === patientId))
          throw new Error(`Seed visit ${visit.id} has no patient`);
        const known = knownVisits.get(visit.id);
        if (!known) {
          clinicEm.create(Visit, {
            ...visit,
            organizationId,
            patient: clinicEm.getReference(Patient, patientId)
          });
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
  }
}
