import type { LegacyPlaintextCopies } from '@launch-clinic/core';

// Sealed property -> the plaintext column the previous release reads.
// Removed with the legacy columns in the contract step
// (docs/runbooks/database-migrations.md).
export const IAM_LEGACY_PLAINTEXT: LegacyPlaintextCopies = {
  User: {
    email: 'legacyEmail',
    name: 'legacyName',
    firstName: 'legacyFirstName',
    lastName: 'legacyLastName',
    image: 'legacyImage',
    phoneNumber: 'legacyPhoneNumber'
  },
  Invitation: { email: 'legacyEmail' },
  Session: { ipAddress: 'legacyIpAddress', userAgent: 'legacyUserAgent' }
};
