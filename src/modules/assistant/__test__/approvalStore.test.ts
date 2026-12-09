import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sharedApprovalStore } from '../agent.config';

const putRecordIfAbsent = vi.hoisted(() =>
  vi.fn<
    (record: {
      key: string;
      value: number;
      ttlMilliseconds: number;
    }) => Promise<boolean>
  >()
);

vi.mock('../bootstrapper', () => ({
  tokens: { TtlCache: 'cache' },
  ci: { resolve: () => ({ putRecordIfAbsent }) }
}));

describe('the shared assistant approval store', () => {
  beforeEach(() => {
    putRecordIfAbsent.mockReset();
    vi.stubEnv('REDIS_KEY_PREFIX', undefined);
    vi.stubEnv('FORKLAUNCH_REDIS_KEY_PREFIX', undefined);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('claims once using the managed component partition and the continuation expiry', async () => {
    vi.stubEnv('REDIS_KEY_PREFIX', 'app:production:assistant:');
    vi.stubEnv('FORKLAUNCH_REDIS_KEY_PREFIX', 'different:application:');
    const seen = new Set<string>();
    putRecordIfAbsent.mockImplementation(async ({ key }) => {
      if (!key.startsWith('app:production:assistant:'))
        throw new Error('NOPERM');
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    const decisions = await Promise.all([
      sharedApprovalStore.claim('assistant:one', 1500),
      sharedApprovalStore.claim('assistant:one', 1500)
    ]);
    expect(decisions.sort()).toEqual([false, true]);
    expect(putRecordIfAbsent).toHaveBeenCalledTimes(2);
    expect(putRecordIfAbsent).toHaveBeenCalledWith({
      key: 'app:production:assistant:agent-approval:assistant:one',
      value: 1,
      ttlMilliseconds: 1500
    });
  });

  it.each([
    ['deployment', 'deployment:agent-approval:'],
    ['deployment::', 'deployment:agent-approval:'],
    [undefined, 'agent-approval:']
  ])(
    'uses the fallback or existing unmanaged namespace (%s)',
    async (fallback, prefix) => {
      vi.stubEnv('FORKLAUNCH_REDIS_KEY_PREFIX', fallback);
      putRecordIfAbsent.mockResolvedValue(true);
      await sharedApprovalStore.claim('assistant:two', 800);
      expect(putRecordIfAbsent).toHaveBeenCalledWith({
        key: `${prefix}assistant:two`,
        value: 1,
        ttlMilliseconds: 800
      });
    }
  );

  it('propagates a denied claim so the framework refuses the decision', async () => {
    vi.stubEnv('REDIS_KEY_PREFIX', 'app:assistant:');
    putRecordIfAbsent.mockRejectedValue(new Error('NOPERM'));
    await expect(
      sharedApprovalStore.claim('assistant:denied', 500)
    ).rejects.toThrow('NOPERM');
    expect(putRecordIfAbsent).toHaveBeenCalledTimes(1);
  });
});
