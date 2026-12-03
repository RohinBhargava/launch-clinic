import { record, string } from '@forklaunch/validator/zod';

// Shared by runtime handlers and the build-time exporter. Keep this module free
// of registrations, environment access, database connections and server imports.
// Readiness for the load balancer: no sign-in, and nothing about any clinic.
// Liveness stays the framework's /health, which checks no dependency.
const ReadinessSchema = {
  service: string,
  status: string,
  checks: record(string, string)
};

export const healthContract = {
  basePath: '/health',
  readiness: {
    method: 'get',
    path: '/ready',
    operationId: 'health.readiness',
    details: {
      name: 'Readiness',
      access: 'public',
      summary:
        'Ready when the database answers within 2 seconds; 503 otherwise',
      responses: { 200: ReadinessSchema, 503: ReadinessSchema }
    }
  }
} as const;
