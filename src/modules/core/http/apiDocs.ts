import { getEnvVar } from '@forklaunch/common';

/**
 * The interactive API reference and the live OpenAPI document are served
 * outside production only; API_DOCS_ENABLED=false also turns them off there.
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
