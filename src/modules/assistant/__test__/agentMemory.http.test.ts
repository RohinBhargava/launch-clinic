import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest';
import {
  startTestJwtIssuer,
  surfaceFromTestClaims,
  type TestJwtIssuer
} from '@forklaunch/testing';
import {
  AI_TASK_RATE_LIMIT,
  AI_TASK_RATE_LIMITED,
  forklaunchExpress,
  ROLES,
  SchemaValidator
} from '@launch-clinic/core';

const fixture = vi.hoisted(() => ({
  jwksUrl: '',
  cache: new Map<string, unknown>(),
  run: vi.fn(async () => ({
    answer: 'Room four.',
    model: 'fixture',
    toolCalls: []
  })),
  log: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
    trace: vi.fn(),
    log: vi.fn(),
    getMetric: vi.fn()
  }
}));

vi.mock('../agent.config', () => ({
  agent: { run: fixture.run },
  agentForConversation: () => ({ run: fixture.run })
}));

vi.mock('../bootstrapper', () => ({
  tokens: {
    JWKS_PUBLIC_KEY_URL: 'jwks',
    OtelCollector: 'logger',
    TtlCache: 'cache'
  },
  ci: {
    resolve(token: string) {
      if (token === 'jwks') return fixture.jwksUrl;
      if (token === 'logger') return fixture.log;
      if (token === 'cache')
        return {
          putRecord: async ({
            key,
            value
          }: {
            key: string;
            value: unknown;
          }) => {
            fixture.cache.set(key, value);
          },
          readRecord: async (key: string) => {
            if (!fixture.cache.has(key)) throw Error('missing');
            return { key, value: fixture.cache.get(key), ttlMilliseconds: 0 };
          },
          deleteRecord: async (key: string) => fixture.cache.delete(key),
          peekRecord: async (key: string) => fixture.cache.has(key)
        };
      throw Error('Unexpected dependency');
    },
    scopedResolver: () => () => {
      throw Error('A regular clinic user needs no sandbox allowance database');
    }
  }
}));

describe('assistant memory over validated HTTP', () => {
  let issuer: TestJwtIssuer;
  let server: Server;
  let base: string;
  let bearer: string;
  beforeAll(async () => {
    issuer = await startTestJwtIssuer();
    fixture.jwksUrl = issuer.jwksUrl;
    vi.stubEnv('ENCRYPTION_KEY', 'test-only-assistant-transcript-key');
    bearer = await issuer.bearer({
      sub: 'staff',
      sessionId: 'session',
      activeOrganizationId: 'clinic',
      roles: [ROLES.VIEWER]
    });
    const { agentRouter } = await import('../api/routes/agent.routes');
    const app = forklaunchExpress(SchemaValidator(), fixture.log as never, {
      auth: surfaceFromTestClaims
    });
    app.use(agentRouter);
    server = await new Promise<Server>((resolve) => {
      const listener = app.internal.listen(0, '127.0.0.1', () =>
        resolve(listener)
      );
    });
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1/agent`;
  });
  beforeEach(() => {
    fixture.cache.clear();
    fixture.run.mockClear();
  });
  afterAll(async () => {
    if (server)
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve()))
      );
    await issuer?.close();
    vi.unstubAllEnvs();
  });
  const post = (
    path: string,
    body: Record<string, string>,
    authorization?: string
  ) =>
    fetch(`${base}/${path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(authorization ? { authorization } : {})
      },
      body: JSON.stringify(body)
    });
  it('returns no-store for empty history, a model-backed turn, and reopening its saved reply', async () => {
    const empty = await post('history', { memory: '' }, bearer);
    expect(empty.status).toBe(200);
    expect(empty.headers.get('cache-control')).toBe('no-store');
    expect(await empty.json()).toEqual({ messages: [] });
    const answer = await post('tasks', { task: 'Which room?' }, bearer);
    expect(answer.status).toBe(200);
    expect(answer.headers.get('cache-control')).toBe('no-store');
    const turn = await answer.json();
    expect(turn).toMatchObject({
      answer: 'Room four.',
      memory: expect.any(String)
    });
    const remembered = await post('history', { memory: turn.memory }, bearer);
    expect(remembered.status).toBe(200);
    expect(remembered.headers.get('cache-control')).toBe('no-store');
    expect(await remembered.json()).toEqual({
      messages: [
        { role: 'user', content: 'Which room?' },
        { role: 'assistant', content: 'Room four.' }
      ]
    });
  });
  it('keeps both routes signed-in only when no token is presented', async () => {
    for (const [path, body] of [
      ['history', { memory: '' }],
      ['tasks', { task: 'Which room?' }]
    ] as const) {
      expect((await post(path, body)).status).toBe(401);
    }
    expect(fixture.run).not.toHaveBeenCalled();
  });
  it('preserves the 429 and does not run the model past the user allowance', async () => {
    for (let count = 0; count < AI_TASK_RATE_LIMIT.limit; count++) {
      const accepted = await post('tasks', { task: 'Which room?' }, bearer);
      expect(accepted.status).toBe(200);
      await accepted.arrayBuffer();
    }
    const denied = await post('tasks', { task: 'Which room?' }, bearer);
    expect(denied.status).toBe(429);
    expect(denied.headers.get('cache-control')).toBe('no-store');
    expect(await denied.text()).toContain(AI_TASK_RATE_LIMITED);
    expect(fixture.run).toHaveBeenCalledTimes(AI_TASK_RATE_LIMIT.limit);
  });
});
