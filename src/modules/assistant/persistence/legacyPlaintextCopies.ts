import type { LegacyPlaintextCopies } from '@launch-clinic/core';

// Sealed property -> the plaintext column the previous release reads.
// Removed with the legacy column in the contract step
// (docs/runbooks/database-migrations.md).
export const ASSISTANT_LEGACY_PLAINTEXT: LegacyPlaintextCopies = {
  AssistantRecord: { message: 'legacyMessage' }
};
