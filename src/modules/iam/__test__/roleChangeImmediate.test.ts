import { describe, expect, it, vi } from 'vitest';

// What IAM answers for the caller's roles in their clinic right now. Tests
// change it to model an admin demoting the user.
let currentRoles: string[] = ['admin'];
const lookups = vi.fn();

vi.mock('@forklaunch/universal-sdk', () => ({
  universalSdk: async () => ({
    user: {
      surfaceScopedRoles: async () => {
        lookups();
        return {
          code: 200,
          response: currentRoles.map((name) => ({ name }))
        };
      }
    }
  })
}));

const payload = {
  sub: '00000000-0000-4000-8000-000000000011',
  sessionId: '00000000-0000-4000-8000-000000000012',
  activeOrganizationId: '00000000-0000-4000-8000-000000000013'
};

describe('a role change takes effect on the very next request', () => {
  it('a demoted user loses the role immediately: no cached roles are served', async () => {
    const { createSurfaceRoles } = await import('../surfacing');
    // An auth cache that would answer "admin" forever if anything read it.
    const staleCache = {
      getCachedRoles: vi.fn(async () => new Set(['admin'])),
      getCachedPermissions: vi.fn(async () => new Set(['platform_write']))
    };
    const surfaceRoles = await createSurfaceRoles({
      authCacheService: staleCache as never,
      iamUrl: 'http://iam.test',
      hmacSecretKey: 'test-secret'
    });

    expect(await surfaceRoles(payload as never)).toEqual(new Set(['admin']));
    currentRoles = ['viewer'];
    expect(await surfaceRoles(payload as never)).toEqual(new Set(['viewer']));
    currentRoles = [];
    expect(await surfaceRoles(payload as never)).toEqual(new Set());

    expect(lookups).toHaveBeenCalledTimes(3);
    expect(staleCache.getCachedRoles).not.toHaveBeenCalled();
  });
});
