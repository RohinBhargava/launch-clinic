import {
  array,
  boolean,
  number,
  optional,
  string
} from '@forklaunch/validator/zod';

// Shared by runtime handlers and the build-time exporter. Keep this module free
// of registrations, environment access, database connections and server imports.
export const demoSandboxContract = {
  basePath: '/internal/demo-sandbox',
  // IAM calls this while it makes a sandbox (key services use between themselves).
  seed: {
    method: 'post',
    path: '/seed',
    operationId: 'demoSandbox.seed',
    details: {
      name: 'Seed Demo Sandbox',
      summary:
        "Writes the demo's sample patients and visits into a new sandbox's two clinics",
      access: 'internal',
      auth: { scheme: 'hmac' },
      body: {
        sandboxId: string,
        organizations: { maple: string, harbor: string }
      },
      responses: { 200: { patientsCreated: number, visitsCreated: number } }
    }
  },
  // Called by the platform on a schedule (`forklaunch app schedule ...
  // --call /internal/demo-sandbox/sweep`), or by a person with a call signed
  // with DEMO_SEED_SECRET, like the demo reset. The handler checks the
  // signature on every call.
  sweep: {
    method: 'post',
    path: '/sweep',
    operationId: 'demoSandbox.sweep',
    details: {
      name: 'Sweep Demo Sandboxes',
      summary:
        'Scheduled call: deletes every ended demo sandbox in every service (audit rows stay)',
      access: 'public',
      responses: {
        200: {
          // Another sweep was still running, so this one did nothing.
          skipped: optional(boolean),
          due: number,
          purged: number,
          failed: array({ sandboxId: string, error: string }),
          rows: number
        },
        401: string
      }
    }
  }
} as const;
