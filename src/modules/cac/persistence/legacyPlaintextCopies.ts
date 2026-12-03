import type { LegacyPlaintextCopies } from '@launch-clinic/core';

// Sealed property -> the plaintext column the previous release reads.
// Removed with the legacy columns in the contract step
// (docs/runbooks/database-migrations.md).
export const CAC_LEGACY_PLAINTEXT: LegacyPlaintextCopies = {
  Patient: { mrn: 'legacyMrn' },
  Diagnosis: { icd10Code: 'legacyIcd10Code' },
  Charge: { procedureCode: 'legacyProcedureCode' },
  Denial: { message: 'legacyMessage', code: 'legacyCode' },
  Encounter: { visitDate: { property: 'legacyVisitDate', date: true } }
};
