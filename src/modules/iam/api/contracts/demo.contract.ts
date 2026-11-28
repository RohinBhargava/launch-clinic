import { SchemaValidator } from '@forklaunch/validator/zod';

const schemaValidator = SchemaValidator();
const { string, number, boolean } = schemaValidator;

// Shared by runtime handlers and the build-time exporter. Keep this module free
// of registrations, environment access, database connections and server imports.
export const demoContract = {
  basePath: '/internal',
  // Called by the visits service's demo reset (which the platform calls on a
  // schedule), with the key services use between themselves. It creates the
  // demo sign-ins and clinics, or puts them back the way they were.
  seedDemo: {
    method: 'post',
    path: '/demo/seed',
    operationId: 'demo.seedDemo',
    details: {
      name: 'Seed Demo',
      summary:
        'Creates the demo sign-ins and the two demo clinics, or restores them; answers 409 when no demo passwords are configured',
      access: 'internal',
      auth: { scheme: 'hmac' },
      // Accepted from the caller like the other services' demo seeds. IAM
      // always restores: its demo accounts and clinics have one right state.
      body: { restore: schemaValidator.optional(boolean) },
      responses: {
        200: {
          usersCreated: number,
          usersAlreadyThere: number,
          passwordsRestored: number,
          clinicsCreated: number,
          membershipsAdded: number,
          membershipsRemoved: number,
          invitationsRemoved: number,
          organizations: { maple: string, harbor: string }
        },
        409: string
      }
    }
  }
} as const;
