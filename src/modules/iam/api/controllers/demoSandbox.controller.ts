import {
  bindRuntimeAuth,
  handlers,
  schemaValidator
} from '@launch-clinic/core';
import type { EntityManager } from '@mikro-orm/core';
import { safeErrorFields } from '@launch-clinic/monitoring';
import { BetterAuth } from '../../auth';
import { ci, tokens } from '../../bootstrapper';
import {
  DemoSandboxDisabledError,
  DemoSandboxLimitError,
  DemoSandboxNotFoundError,
  DemoSandboxService,
  DemoSandboxUnauthorizedError,
  type SandboxInfo
} from '../../domain/services/demoSandbox.service';
import { AUTH_ENCRYPTION_CONTEXT } from '../../domain/utils/authEncryptionPolicy.util';
import {
  clientAddressOf,
  demoSandboxesEnabled,
  originAllowed,
  visitsUrl
} from '../../domain/utils/demoSandboxSettings.util';
import {
  demoSandboxContract,
  demoSandboxInternalContract
} from '../contracts/demoSandbox.contract';

const openTelemetryCollector = ci.resolve(tokens.OtelCollector);
const HMAC_SECRET_KEY = ci.resolve(tokens.HMAC_SECRET_KEY);
const CORS_ORIGINS = ci.resolve(tokens.CORS_ORIGINS) ?? [];
// IAM's own factory binds every entity manager it makes. The registry
// (DemoSandbox) and the sign-ins live under the identity-service context, as
// Better Auth's rows do; a sandbox clinic's rows under that clinic.
const entityManagerFactory = ci.scopedResolver(tokens.EntityManager);

export const demoSandboxService = new DemoSandboxService(
  ci.resolve(tokens.BetterAuth) as BetterAuth,
  {
    shared: () =>
      entityManagerFactory({
        context: { tenantId: AUTH_ENCRYPTION_CONTEXT }
      }) as EntityManager,
    forTenant: (organizationId) =>
      entityManagerFactory({
        context: { tenantId: organizationId }
      }) as EntityManager
  },
  {
    enabled: demoSandboxesEnabled(),
    hmacSecretKey: HMAC_SECRET_KEY,
    visitsUrl: visitsUrl(),
    log: (message, meta) => openTelemetryCollector.info(message, meta)
  }
);

const shown = (sandbox: SandboxInfo) => ({
  sandboxId: sandbox.sandboxId,
  role: sandbox.role,
  expiresAt: sandbox.expiresAt.toISOString(),
  lifetimeMinutes: sandbox.lifetimeMinutes
});

type IncomingHeaders = Record<string, string | string[] | undefined>;
const toHeaders = (incoming: IncomingHeaders) => {
  const headers = new Headers();
  for (const [name, value] of Object.entries(incoming))
    if (typeof value === 'string') headers.set(name, value);
  return headers;
};
const userAgentOf = (incoming: IncomingHeaders) =>
  typeof incoming['user-agent'] === 'string'
    ? incoming['user-agent']
    : undefined;

export const demoSandboxStatus = handlers.get(
  schemaValidator,
  demoSandboxContract.status.path,
  demoSandboxContract.status.details,
  async (req, res) => {
    const current = demoSandboxService.enabled
      ? await demoSandboxService.current(
          toHeaders(req.headers as IncomingHeaders)
        )
      : null;
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      enabled: demoSandboxService.enabled,
      lifetimeMinutes: demoSandboxService.lifetimeMinutes,
      ...(current ? { sandbox: shown(current) } : {})
    });
  }
);

export const startDemoSandbox = handlers.post(
  schemaValidator,
  demoSandboxContract.start.path,
  demoSandboxContract.start.details,
  async (req, res) => {
    const headers = req.headers as IncomingHeaders;
    if (!originAllowed({ headers }, CORS_ORIGINS)) {
      res.status(403).send('Start the demo from its own website.');
      return;
    }
    try {
      // `role` is which of the three made-up people to try: Maple front
      // desk, Harbor front desk or the nurse. It names no existing account
      // and grants nothing outside the brand-new sandbox this call creates,
      // whose three sign-ins all belong to this visitor alone.
      const started = await demoSandboxService.start({
        role: req.body.role,
        clientAddress: clientAddressOf({
          headers,
          socket: (req as { socket?: { remoteAddress?: string } }).socket
        }),
        userAgent: userAgentOf(headers)
      });
      res.setHeader('Set-Cookie', started.cookies);
      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json(shown(started));
    } catch (error) {
      if (error instanceof DemoSandboxDisabledError) {
        res.status(404).send(error.message);
        return;
      }
      if (error instanceof DemoSandboxLimitError) {
        res.setHeader('Retry-After', String(error.retryAfterSeconds));
        res.status(429).send(error.message);
        return;
      }
      openTelemetryCollector.error('A demo sandbox could not be made', {
        operation: 'demo-sandbox.start',
        role: req.body.role,
        ...safeErrorFields(error)
      });
      res
        .status(502)
        .send('The demo could not be set up just now. Try again in a minute.');
    }
  }
);

export const switchDemoSandboxRole = handlers.post(
  schemaValidator,
  demoSandboxContract.switchRole.path,
  demoSandboxContract.switchRole.details,
  async (req, res) => {
    const headers = req.headers as IncomingHeaders;
    if (!originAllowed({ headers }, CORS_ORIGINS)) {
      res.status(403).send('Switch from the demo’s own website.');
      return;
    }
    try {
      // The sandbox, and so who may be switched to, comes from the verified
      // session cookie; the body only picks one of that sandbox's people.
      const switched = await demoSandboxService.switchRole(
        toHeaders(headers),
        req.body.role,
        userAgentOf(headers)
      );
      res.setHeader('Set-Cookie', switched.cookies);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(shown(switched));
    } catch (error) {
      if (error instanceof DemoSandboxUnauthorizedError) {
        res.status(401).send(error.message);
        return;
      }
      if (error instanceof DemoSandboxNotFoundError) {
        res.status(404).send(error.message);
        return;
      }
      throw error;
    }
  }
);

export const dueDemoSandboxes = handlers.post(
  schemaValidator,
  demoSandboxInternalContract.due.path,
  bindRuntimeAuth(demoSandboxInternalContract.due.details, {
    secretKeys: { default: HMAC_SECRET_KEY }
  }),
  async (req, res) => {
    res
      .status(200)
      .json({ sandboxes: await demoSandboxService.due(req.body.limit) });
  }
);

export const purgeDemoSandboxAccounts = handlers.post(
  schemaValidator,
  demoSandboxInternalContract.purgeAccounts.path,
  bindRuntimeAuth(demoSandboxInternalContract.purgeAccounts.details, {
    secretKeys: { default: HMAC_SECRET_KEY }
  }),
  async (req, res) => {
    try {
      res.status(200).json({
        rows: await demoSandboxService.purge(
          req.body.sandboxId,
          req.body.report
        )
      });
    } catch (error) {
      if (error instanceof DemoSandboxNotFoundError) {
        res.status(404).send(error.message);
        return;
      }
      throw error;
    }
  }
);
