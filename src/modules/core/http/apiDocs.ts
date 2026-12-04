import { getEnvVar } from '@forklaunch/common';

/**
 * Whether the interactive API reference gets its custom sources (outside
 * production only; API_DOCS_ENABLED=false also turns it off there). The
 * OpenAPI document and its hash stay served everywhere: the universal SDK
 * fetches them at runtime for service-to-service calls (IAM role lookups),
 * and turning them off denied every signed-in request in production.
 */
export function apiDocsEnabled(
  env: { NODE_ENV?: string; API_DOCS_ENABLED?: string } = {
    NODE_ENV: getEnvVar('NODE_ENV'),
    API_DOCS_ENABLED: getEnvVar('API_DOCS_ENABLED')
  }
): boolean {
  if (env.NODE_ENV === 'production') return false;
  return env.API_DOCS_ENABLED !== 'false';
}

type DocsRequest = { path?: string; url?: string };
type DocsResponse = {
  status: (code: number) => { send: (body: string) => unknown };
};

/**
 * Answers 404 for the interactive API reference (`docsPath` and below) when
 * {@link apiDocsEnabled} is false, so production never serves it. The
 * OpenAPI document the SDKs read lives at `/api/<version>/openapi`, outside
 * `docsPath`, and is unaffected. Register it before the framework mounts the
 * reference (that happens in `listen`).
 */
export function apiDocsGuard(docsPath: string, enabled: boolean = apiDocsEnabled()) {
  return (req: DocsRequest, res: DocsResponse, next: () => void) => {
    const path = (req.path ?? req.url ?? '').split('?')[0];
    if (!enabled && (path === docsPath || path.startsWith(`${docsPath}/`))) {
      res.status(404).send('Not Found');
      return;
    }
    next();
  };
}
