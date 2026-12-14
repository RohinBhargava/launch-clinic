import { recordRef } from '@launch-clinic/monitoring';
import {
  MetricsDefinition,
  OpenTelemetryCollector
} from '@forklaunch/core/http';
import {
  EntityManager,
  UniqueConstraintViolationException
} from '@mikro-orm/postgresql';
import { Charge } from '../persistence/entities/charge.entity';
import { Claim } from '../persistence/entities/claim.entity';
import { Diagnosis } from '../persistence/entities/diagnosis.entity';
import { Encounter } from '../persistence/entities/encounter.entity';
import { Patient } from '../persistence/entities/patient.entity';
import { recordPhiAudit } from './phiAudit';
import { randomUUID } from 'node:crypto';

export interface RecordEncounterCommand {
  /** The caller's own identifier for the patient. Stored as the MRN. */
  patientReference: string;
  visitDate: Date;
  diagnosisCodes: string[];
  charges: { procedureCode: string; units: number; amountCents?: number }[];
}

export interface RecordedEncounter {
  id: string;
  /** The claim already built from this encounter, when there is one. */
  claim?: { id: string; status: string; codeSetType: string };
}

// Launch Clinic's addition to the generated module. cac-base ships no route
// that creates a patient, an encounter, its diagnoses or its charge lines: it
// expects the adopting app to put them in this service's database before it
// builds and scrubs a claim. This is that step, as a route the visits service
// calls, so no other service writes to these tables.
//
// What it stores is what the claim check reads: codes, units, the visit date
// and a patient reference. No name, date of birth or note.
export class EncounterIntakeService {
  constructor(
    private readonly em: EntityManager,
    private readonly otel: OpenTelemetryCollector<MetricsDefinition>
  ) {}

  /**
   * Creates the encounter with the given id, or replaces its diagnoses and
   * charge lines when it exists. Returns null when that id belongs to
   * another organization.
   */
  async recordEncounter(
    organizationId: string,
    recordedBy: string,
    id: string,
    command: RecordEncounterCommand
  ): Promise<RecordedEncounter | null> {
    // Only the patient's id is needed here (to link and audit), so the
    // encrypted identity columns are not read or decrypted.
    let patient: { id: string } | null = await this.em.findOne(
      Patient,
      { organizationId, mrn: command.patientReference },
      { fields: ['id'] }
    );
    if (patient) {
      recordPhiAudit(this.em, {
        organizationId,
        actorId: recordedBy,
        action: 'read',
        entityType: 'Patient',
        recordId: patient.id
      });
    } else {
      const patientId = randomUUID();
      patient = this.em.create(Patient, {
        id: patientId,
        organizationId,
        mrn: command.patientReference
      });
      this.em.persist(patient);
      recordPhiAudit(this.em, {
        organizationId,
        actorId: recordedBy,
        action: 'create',
        entityType: 'Patient',
        recordId: patientId
      });
    }

    const existing = await this.em.findOne(
      Encounter,
      { id, organizationId },
      { populate: ['charges', 'diagnoses'] }
    );
    if (existing) {
      if (existing.patient.id !== patient.id) return null;
      // What this change replaces, kept in the record history (encrypted),
      // so an alteration of the record can be seen and undone.
      recordPhiAudit(this.em, {
        organizationId,
        actorId: recordedBy,
        action: 'update',
        entityType: 'Encounter',
        recordId: id,
        changedFields: ['visitDate', 'diagnoses', 'charges'],
        patientId: patient.id,
        previousValues: {
          visitDate: existing.visitDate.deanon.toISOString(),
          diagnoses: existing.diagnoses
            .getItems()
            .map((diagnosis) => diagnosis.icd10Code.deanon),
          charges: existing.charges.getItems().map((charge) => ({
            procedureCode: charge.procedureCode.deanon,
            units: charge.units,
            amount: charge.amount
          }))
        }
      });
      this.em.assign(existing, { visitDate: command.visitDate });
      for (const diagnosis of existing.diagnoses.getItems()) {
        recordPhiAudit(this.em, {
          organizationId,
          actorId: recordedBy,
          action: 'delete',
          entityType: 'Diagnosis',
          recordId: diagnosis.id,
          patientId: patient.id,
          previousValues: {
            icd10Code: diagnosis.icd10Code.deanon
          }
        });
      }
      for (const charge of existing.charges.getItems()) {
        recordPhiAudit(this.em, {
          organizationId,
          actorId: recordedBy,
          action: 'delete',
          entityType: 'Charge',
          recordId: charge.id,
          patientId: patient.id,
          previousValues: {
            procedureCode: charge.procedureCode.deanon,
            units: charge.units,
            amount: charge.amount
          }
        });
      }
      this.em.remove([
        ...existing.charges.getItems(),
        ...existing.diagnoses.getItems()
      ]);
    } else {
      this.em.persist(
        this.em.create(Encounter, {
          id,
          organizationId,
          patient: patient.id,
          // The module's "provider" is the staff member behind the encounter.
          // The clinic app does not model clinicians, so this is whoever
          // recorded it.
          providerId: recordedBy,
          visitDate: command.visitDate
        })
      );
      recordPhiAudit(this.em, {
        organizationId,
        actorId: recordedBy,
        action: 'create',
        entityType: 'Encounter',
        recordId: id
      });
    }
    const encounter = this.em.getReference(Encounter, id);

    command.diagnosisCodes.forEach((icd10Code, index) => {
      const diagnosisId = randomUUID();
      this.em.persist(
        this.em.create(Diagnosis, {
          id: diagnosisId,
          organizationId,
          encounter,
          icd10Code,
          lineNumber: index + 1
        })
      );
      recordPhiAudit(this.em, {
        organizationId,
        actorId: recordedBy,
        action: 'create',
        entityType: 'Diagnosis',
        recordId: diagnosisId
      });
    });
    command.charges.forEach((charge, index) => {
      const chargeId = randomUUID();
      this.em.persist(
        this.em.create(Charge, {
          id: chargeId,
          organizationId,
          encounter,
          procedureCode: charge.procedureCode,
          units: charge.units,
          amount: (charge.amountCents ?? 0) / 100,
          lineNumber: index + 1
        })
      );
      recordPhiAudit(this.em, {
        organizationId,
        actorId: recordedBy,
        action: 'create',
        entityType: 'Charge',
        recordId: chargeId
      });
    });
    // flush on its own statement, so it runs inside the tenant wrapper.
    // The tenant filter hides other organizations' rows, so an id taken by
    // another organization looks free above; the primary key refuses it here
    // and the whole flush rolls back.
    try {
      await this.em.flush();
    } catch (error) {
      if (!existing && error instanceof UniqueConstraintViolationException) {
        this.em.clear();
        return null;
      }
      throw error;
    }

    const claim = await this.em.findOne(Claim, {
      encounter: id,
      organizationId
    });
    if (claim) {
      recordPhiAudit(this.em, {
        organizationId,
        actorId: recordedBy,
        action: 'read',
        entityType: 'Claim',
        recordId: claim.id
      });
      await this.em.flush();
    }
    // How many diagnoses and charges an encounter has is clinical detail: it
    // stays in the record (and its audit trail), not in telemetry.
    this.otel.info('Recorded encounter', { encounterRef: recordRef(id) });
    return {
      id,
      claim: claim
        ? { id: claim.id, status: claim.status, codeSetType: claim.codeSetType }
        : undefined
    };
  }
}
