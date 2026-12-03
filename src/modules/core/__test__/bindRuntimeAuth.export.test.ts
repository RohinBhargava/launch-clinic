import { afterEach, describe, expect, it } from 'vitest';
import { bindRuntimeAuth } from '../auth/bindRuntimeAuth';

const hmacRoute = { auth: { scheme: 'hmac' as const } };

describe('bindRuntimeAuth during contract export', () => {
  const previous = process.env.FORKLAUNCH_MODE;
  afterEach(() => {
    if (previous === undefined) delete process.env.FORKLAUNCH_MODE;
    else process.env.FORKLAUNCH_MODE = previous;
  });

  it('refuses an empty HMAC secret at runtime', () => {
    delete process.env.FORKLAUNCH_MODE;
    expect(() =>
      bindRuntimeAuth(hmacRoute, { secretKeys: { default: '' } })
    ).toThrow('Invalid runtime authentication binding');
  });

  it('describes the route during `forklaunch openapi export` without secrets or a nonce store', () => {
    process.env.FORKLAUNCH_MODE = 'openapi';
    const inertNonceStore = {} as never;
    const bound = bindRuntimeAuth(hmacRoute, {
      secretKeys: { default: '' },
      nonceStore: inertNonceStore
    }) as { auth: { hmac: { secretKeys: Record<string, string> } } };
    expect(bound.auth.hmac.secretKeys.default).toBe('openapi-export');
  });

  it('still validates the policy during export', () => {
    process.env.FORKLAUNCH_MODE = 'openapi';
    expect(() =>
      bindRuntimeAuth(
        { auth: { scheme: 'hmac' as const, unexpected: true } as never },
        { secretKeys: { default: '' } } as never
      )
    ).toThrow('Invalid runtime authentication binding');
  });
});
