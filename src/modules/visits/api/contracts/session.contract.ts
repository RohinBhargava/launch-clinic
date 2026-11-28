import { string } from '@forklaunch/validator/zod';

// What every signed-in route needs from the IAM session token. The clinic a
// request belongs to is the organization the user is signed in to: a token
// without one is refused before any handler runs.
export const ClinicSessionSchema = {
  sub: string,
  sessionId: string,
  activeOrganizationId: string
};

// Roles come from the user's membership of that organization (IAM).
const READ_ROLES = ['viewer', 'editor', 'admin', 'owner', 'system'];
const WRITE_ROLES = ['editor', 'admin', 'owner', 'system'];
const ADMIN_ROLES = ['admin', 'owner', 'system'];

export const staffRead = {
  scheme: 'jwt',
  allowedRoles: READ_ROLES,
  sessionSchema: ClinicSessionSchema
} as const;

export const staffWrite = {
  scheme: 'jwt',
  allowedRoles: WRITE_ROLES,
  sessionSchema: ClinicSessionSchema
} as const;

export const clinicAdmin = {
  scheme: 'jwt',
  allowedRoles: ADMIN_ROLES,
  sessionSchema: ClinicSessionSchema
} as const;

// Answers every signed-in route can give besides its own.
export const failures = {
  400: string,
  401: string,
  403: string,
  404: string,
  409: string,
  502: string
} as const;
