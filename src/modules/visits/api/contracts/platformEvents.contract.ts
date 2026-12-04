import { string, unknown } from '@forklaunch/validator/zod';

// Shared by runtime handlers and the build-time exporter. Keep this module free
// of registrations, environment access, database connections and server imports.
// Public to the framework's sign-in checks because the caller is the platform,
// not a user: the handler verifies the platform's signature on every event.
export const platformEventsContract = {
  basePath: '/platform-events',
  receivePlatformEvent: {
    method: 'post',
    path: '/:feature',
    operationId: 'platformEvents.receivePlatformEvent',
    details: {
      name: 'ReceivePlatformEvent',
      access: 'public',
      summary: 'Receives a signed event from the ForkLaunch platform',
      params: { feature: string.max(64) },
      body: unknown,
      responses: { 200: string, 401: string, 404: string }
    }
  }
} as const;
