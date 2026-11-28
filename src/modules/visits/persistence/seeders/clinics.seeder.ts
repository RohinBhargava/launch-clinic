import { wrapEmWithTenantContext } from '@forklaunch/core/persistence';
import { EntityManager } from '@mikro-orm/core';
import { Seeder } from '@mikro-orm/seeder';
import { seedClinics } from '../seed.data';
import { Clinic, Patient, Visit } from '../entities';

// Seeds two clinics, each with its own patients and visits. Each clinic is
// written through an entity manager bound to that clinic, so its protected
// fields are encrypted with that clinic's key.
export class ClinicsSeeder extends Seeder {
  async run(em: EntityManager): Promise<void> {
    for (const clinic of seedClinics) {
      const { organizationId } = clinic;
      const clinicEm = wrapEmWithTenantContext(em.fork(), organizationId);

      clinicEm.create(Clinic, {
        organizationId,
        name: clinic.name,
        timezone: clinic.timezone
      });
      const patients = new Map(
        clinic.patients.map((patient) => [
          patient.id,
          clinicEm.create(Patient, { ...patient, organizationId })
        ])
      );
      for (const { patientId, ...visit } of clinic.visits) {
        const patient = patients.get(patientId);
        if (!patient) throw new Error(`Seed visit ${visit.id} has no patient`);
        clinicEm.create(Visit, { ...visit, organizationId, patient });
      }
      await clinicEm.flush();
    }
  }
}
