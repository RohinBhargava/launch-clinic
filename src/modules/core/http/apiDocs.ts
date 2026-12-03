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
