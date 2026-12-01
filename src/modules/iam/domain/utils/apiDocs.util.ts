import { getEnvVar } from '@forklaunch/common';

/**
 * The interactive API reference and the live OpenAPI document are served in
 * development; in production only when API_DOCS_ENABLED=true.
 */
export function apiDocsEnabled(
  env: { NODE_ENV?: string; API_DOCS_ENABLED?: string } = {
    NODE_ENV: getEnvVar('NODE_ENV'),
    API_DOCS_ENABLED: getEnvVar('API_DOCS_ENABLED')
  }
): boolean {
  if (env.API_DOCS_ENABLED != null && env.API_DOCS_ENABLED !== '')
    return env.API_DOCS_ENABLED === 'true';
  return env.NODE_ENV !== 'production';
}
