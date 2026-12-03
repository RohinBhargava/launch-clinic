import {
  array,
  boolean,
  enum_,
  number,
  optional,
  record,
  string
} from '@forklaunch/validator/zod';

// Shared by runtime handlers and the build-time exporter. Keep this module free
// of registrations, environment access, database connections and server imports.

/** Maple Street front desk, Harbor front desk, or the floating nurse at both. */
const SandboxRoleSchema = enum_({
  maple: 'maple',
  harbor: 'harbor',
  both: 'both'
} as const);

// Set-Cookie carries the ordinary sign-in cookie; nothing here is cached.
const responseHeaders = {
  'Cache-Control': optional(string),
  'Set-Cookie': optional(array(string)),
  'Retry-After': optional(string)
};

const SandboxSchema = {
  sandboxId: string,
  role: SandboxRoleSchema,
  // ISO 8601: when this sandbox and everything in it is deleted.
  expiresAt: string,
  lifetimeMinutes: number
};

// "Try the demo": the website's own calls. Served on IAM's address next to
// /api/auth, so the session cookie they set is the ordinary sign-in cookie.
export const demoSandboxContract = {
  basePath: '/api/demo-sandbox',
  status: {
    method: 'get',
    path: '/',
    operationId: 'demoSandbox.status',
    details: {
      name: 'Demo Sandbox Status',
      summary:
        'Whether sandboxes can be started here, how long one lives, and the sandbox the signed-in visitor is in',
      access: 'public',
      responseHeaders,
      responses: {
        200: {
          enabled: boolean,
          lifetimeMinutes: number,
          sandbox: optional(SandboxSchema)
        }
      }
    }
  },
  start: {
    method: 'post',
    path: '/',
    operationId: 'demoSandbox.start',
    details: {
      name: 'Start Demo Sandbox',
      summary:
        'Makes a private copy of the demo clinics and signs the visitor in as the person they picked; no password or sign-up',
      access: 'public',
      body: { role: SandboxRoleSchema },
      responseHeaders,
      responses: {
        201: SandboxSchema,
        403: string,
        404: string,
        429: string,
        502: string
      }
    }
  },
  switchRole: {
    method: 'post',
    path: '/switch',
    operationId: 'demoSandbox.switchRole',
    details: {
      name: 'Switch Demo Sandbox Role',
      summary:
        "Signs the visitor in as another of their own sandbox's three people",
      access: 'public',
      body: { role: SandboxRoleSchema },
      responseHeaders,
      responses: { 200: SandboxSchema, 401: string, 403: string, 404: string }
    }
  }
} as const;

// For the sandbox sweep in the visits service (key services use between themselves).
export const demoSandboxInternalContract = {
  basePath: '/internal/demo-sandbox',
  due: {
    method: 'post',
    path: '/due',
    operationId: 'demoSandbox.due',
    details: {
      name: 'Due Demo Sandboxes',
      summary:
        'Ends every sandbox whose time is up (signing everyone in it out) and lists the ended ones whose data is still there',
      access: 'internal',
      auth: { scheme: 'hmac' },
      body: { limit: optional(number) },
      responses: {
        200: {
          sandboxes: array({
            sandboxId: string,
            organizationIds: array(string),
            userIds: array(string)
          })
        }
      }
    }
  },
  purgeAccounts: {
    method: 'post',
    path: '/purge-accounts',
    operationId: 'demoSandbox.purgeAccounts',
    details: {
      name: 'Purge Demo Sandbox Accounts',
      summary:
        "Deletes an ended sandbox's sign-ins and clinics once every other service has deleted its rows, and records the purge",
      access: 'internal',
      auth: { scheme: 'hmac' },
      body: {
        sandboxId: string,
        report: record(string, record(string, number))
      },
      responses: { 200: { rows: record(string, number) }, 404: string }
    }
  }
} as const;
