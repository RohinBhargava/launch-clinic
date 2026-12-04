import { describe, expect, it, vi } from 'vitest';
import { apiDocsEnabled, apiDocsGuard } from '../http/apiDocs';

function run(guard: ReturnType<typeof apiDocsGuard>, path: string) {
  const send = vi.fn();
  const status = vi.fn(() => ({ send }));
  const next = vi.fn();
  guard({ path }, { status }, next);
  return { status, next };
}

describe('API reference guard', () => {
  it('is off in production whatever API_DOCS_ENABLED says', () => {
    expect(apiDocsEnabled({ NODE_ENV: 'production', API_DOCS_ENABLED: 'true' })).toBe(false);
  });

  it('answers 404 for the reference and its assets when docs are off', () => {
    const guard = apiDocsGuard('/api/v1/docs', false);
    for (const path of ['/api/v1/docs', '/api/v1/docs/', '/api/v1/docs/scalar.js']) {
      const { status, next } = run(guard, path);
      expect(status).toHaveBeenCalledWith(404);
      expect(next).not.toHaveBeenCalled();
    }
  });

  it('leaves the OpenAPI document and API routes alone', () => {
    const guard = apiDocsGuard('/api/v1/docs', false);
    for (const path of ['/api/v1/openapi', '/api/v1/docsy', '/health']) {
      const { status, next } = run(guard, path);
      expect(status).not.toHaveBeenCalled();
      expect(next).toHaveBeenCalled();
    }
  });

  it('serves the reference when docs are on', () => {
    const { status, next } = run(apiDocsGuard('/api/v1/docs', true), '/api/v1/docs');
    expect(status).not.toHaveBeenCalled();
    expect(next).toHaveBeenCalled();
  });
});
