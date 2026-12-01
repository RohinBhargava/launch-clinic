import { describe, expect, it, vi } from 'vitest';
import { createSurfaceRoles, iamBreaker } from '../surfacing';

const payload = {
  sub: '00000000-0000-4000-8000-000000000001',
  sessionId: '00000000-0000-4000-8000-000000000002',
  activeOrganizationId: '00000000-0000-4000-8000-000000000003'
};

describe('a failing IAM is cut off and callers are denied, not left waiting', () => {
  it('denies while IAM is unreachable and opens the circuit after repeated failures', async () => {
    const iamUrl = 'http://127.0.0.1:9';
    const warn = vi.fn();
    const surfaceRoles = await createSurfaceRoles({
      authCacheService: {} as never,
      iamUrl,
      hmacSecretKey: 'test-secret',
      logger: { warn }
    });
    for (let attempt = 0; attempt < 6; attempt += 1) {
      expect(await surfaceRoles(payload as never)).toEqual(new Set());
    }
    expect(iamBreaker(iamUrl).currentState).toBe('open');
    expect(warn).toHaveBeenCalled();
    expect(warn.mock.calls.at(-1)?.[1]).toMatchObject({ kind: 'roles' });
  });
});
