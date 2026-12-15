import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AgentError,
  defineAgent,
  InMemoryApprovalStore,
  type AgentToolContext,
  type ToolSource
} from '@forklaunch/core/agent';
import type {
  GatewayChatCompletion,
  GatewayChatRequest,
  ModelGatewayClient
} from '@forklaunch/core/http';
import { schemaValidator } from '@launch-clinic/core';
import { agentTaskBody, MAX_CONTINUATION_LENGTH } from '../api/contracts/agentTask.contract';
import { instructions, toolSources } from '../agent.config';
import { askBeforeActing } from '../tools/approvals';
import { evidenceEngine } from '../tools/evidence';

const VISITS_URL = 'http://visits.test';
const VISIT_ID = '5b0c3c0e-6f0e-4a55-9d6b-2f1f1f0a1c11';

// What the visits service publishes at /api/v1/openapi, cut down to the
// routes these tests use. Tool names come from each operationId, which the
// framework writes as `<router>.<operation>`.
const visitsOpenApi = {
  openapi: '3.1.0',
  paths: {
    '/visits': {
      get: { operationId: 'visits.listVisits', summary: 'Lists visits' },
      post: {
        operationId: 'visits.createVisit',
        summary: 'Books a visit',
        requestBody: {
          content: { 'application/json': { schema: { type: 'object' } } }
        }
      }
    },
    '/visits/{id}': {
      get: {
        operationId: 'visits.getVisit',
        summary: 'Reads one visit',
        parameters: [{ name: 'id', in: 'path', required: true }]
      }
    },
    '/visits/{id}/cancel': {
      post: {
        operationId: 'visits.cancelVisit',
        summary: 'Cancels a visit',
        parameters: [{ name: 'id', in: 'path', required: true }]
      }
    },
    '/visits/{id}/remind': {
      post: {
        operationId: 'visits.sendVisitReminder',
        summary: 'Sends the patient a reminder',
        parameters: [{ name: 'id', in: 'path', required: true }]
      }
    },
    '/visits/{id}/estimate': {
      post: {
        operationId: 'visits.estimateVisit',
        summary: 'Estimates the price of a visit',
        parameters: [{ name: 'id', in: 'path', required: true }]
      }
    },
    // Not named in the assistant's lists, so never offered to the model.
    '/internal/visits/{id}': {
      get: {
        operationId: 'internal.getReminderContact',
        summary: 'Reads a visit for another service',
        parameters: [{ name: 'id', in: 'path', required: true }]
      },
      delete: {
        operationId: 'internal.deleteVisit',
        summary: 'Deletes a visit',
        parameters: [{ name: 'id', in: 'path', required: true }]
      }
    },
    '/patients': {
      get: { operationId: 'patients.listPatients', summary: 'Lists patients' },
      post: {
        operationId: 'patients.createPatient',
        summary: 'Adds a patient',
        requestBody: {
          content: { 'application/json': { schema: { type: 'object' } } }
        }
      }
    }
  }
};

type ServiceCall = { method: string; path: string; authorization?: string };

/** A stand-in for the visits service: its API description and a few routes. */
function stubVisits() {
  const calls: ServiceCall[] = [];
  const fetchStub = (async (
    input: string | URL | Request,
    init?: RequestInit
  ) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const method = (init?.method ?? 'GET').toUpperCase();
    if (url.pathname === '/api/v1/openapi')
      return Response.json({ latest: visitsOpenApi });
    calls.push({
      method,
      path: url.pathname,
      authorization:
        new Headers(init?.headers).get('authorization') ?? undefined
    });
    if (method === 'GET' && url.pathname === '/visits')
      return Response.json([{ id: VISIT_ID, status: 'scheduled' }]);
    if (method === 'POST' && url.pathname === `/visits/${VISIT_ID}/cancel`)
      return Response.json({ id: VISIT_ID, status: 'cancelled' });
    return new Response('Not found', { status: 404 });
  }) as typeof fetch;
  return { calls, fetch: fetchStub };
}

type ModelTurn =
  | { say: string }
  | { call: { name: string; arguments: Record<string, unknown> } };

/** A stand-in for the model: answers with the scripted turns, in order. */
function stubModel(turns: ModelTurn[]) {
  const requests: GatewayChatRequest[] = [];
  const queue = [...turns];
  const client = (): ModelGatewayClient => ({
    models: async () => ({
      models: [{ id: 'test-model', baa: true }],
      monthlyTokenBudget: 1,
      tokensUsedThisMonth: 0,
      requestsPerMinute: 1
    }),
    chat: {
      completions: {
        create: async (request) => {
          requests.push(structuredClone(request));
          const turn = queue.shift();
          if (!turn) throw new Error('The test model has nothing left to say.');
          const message =
            'say' in turn
              ? { role: 'assistant', content: turn.say }
              : {
                  role: 'assistant',
                  content: null,
                  tool_calls: [
                    {
                      id: `call_${requests.length}`,
                      type: 'function',
                      function: {
                        name: turn.call.name,
                        arguments: JSON.stringify(turn.call.arguments)
                      }
                    }
                  ]
                };
          return {
            id: 'test',
            object: 'chat.completion',
            created: 0,
            model: request.model,
            choices: [{ index: 0, message, finish_reason: 'stop' }]
          } satisfies GatewayChatCompletion;
        },
        // The assistant is built with streaming off in these tests.
        stream: () => {
          throw new Error('Not used.');
        }
      }
    }
  });
  return { client, requests };
}

const user = (userId: string): AgentToolContext => ({
  userId,
  authorization: `Bearer token-of-${userId}`,
  signal: new AbortController().signal
});

/** The real assistant (instructions and tool sources) with model and visits stubbed. */
function buildAssistant(turns: ModelTurn[]) {
  const visits = stubVisits();
  const model = stubModel(turns);
  const agent = defineAgent({
    name: 'assistant',
    instructions,
    model: 'test-model',
    streaming: false,
    continuationSecret: 'test-secret',
    client: model.client,
    approvals: { store: new InMemoryApprovalStore() },
    sources: toolSources({ fetch: visits.fetch })
  });
  return { agent, visits, model };
}

const cancelVisit = {
  call: {
    name: 'visits__visits_cancel_visit',
    arguments: { params: { id: VISIT_ID } }
  }
};

beforeEach(() => {
  process.env.VISITS_URL = VISITS_URL;
  delete process.env.EVIDENCE_MCP_URL;
  delete process.env.EVIDENCE_MCP_TOKEN;
});

describe('front-desk assistant: ask before acting', () => {
  it('lists reads as free to run and every change as needing approval', async () => {
    const { agent } = buildAssistant([]);
    const listing = await agent.listTools(user('ana'));
    expect(
      Object.fromEntries(listing.tools.map((t) => [t.name, t.requiresApproval]))
    ).toEqual({
      current_time: false,
      visits__patients_list_patients: false,
      visits__visits_list_visits: false,
      visits__visits_get_visit: false,
      visits__visits_cancel_visit: true,
      visits__patients_create_patient: true,
      visits__visits_create_visit: true,
      visits__visits_send_visit_reminder: true,
      // Stored on the visit, so it asks too.
      visits__visits_estimate_visit: true
    });
    expect(listing.tools.every((t) => t.available)).toBe(true);
  });

  it('runs a read-only tool straight through', async () => {
    const { agent, visits } = buildAssistant([
      { call: { name: 'visits__visits_list_visits', arguments: {} } },
      { say: 'There is one scheduled visit.' }
    ]);
    const result = await agent.run(
      { task: 'What visits are booked?' },
      user('ana')
    );

    expect(result.approval).toBeUndefined();
    expect(result.answer).toBe('There is one scheduled visit.');
    expect(result.toolCalls).toEqual([
      { id: 'call_1', name: 'visits__visits_list_visits', ok: true }
    ]);
    // Called as the signed-in user, so the visits service applies its own roles.
    expect(visits.calls).toEqual([
      { method: 'GET', path: '/visits', authorization: 'Bearer token-of-ana' }
    ]);
  });

  it('stops on cancelVisit and cancels only after the user approves', async () => {
    const { agent, visits, model } = buildAssistant([
      cancelVisit,
      { say: 'The visit is cancelled.' }
    ]);
    const paused = await agent.run(
      { task: `Cancel visit ${VISIT_ID}` },
      user('ana')
    );

    expect(paused.answer).toBeNull();
    expect(paused.toolCalls).toEqual([]);
    expect(paused.approval).toMatchObject({
      type: 'approval_required',
      id: 'call_1',
      name: 'visits__visits_cancel_visit',
      arguments: { params: { id: VISIT_ID } },
      annotations: { readOnlyHint: false }
    });
    const decision = { continuation: paused.approval!.continuation, decision: 'approve' as const };
    expect(decision.continuation.length).toBeGreaterThan(4000);
    expect(schemaValidator.validate(agentTaskBody, decision)).toBe(true);
    expect(schemaValidator.validate(agentTaskBody, {
      ...decision, continuation: 'a'.repeat(MAX_CONTINUATION_LENGTH + 1)
    })).toBe(false);
    // Nothing has reached the visits service yet.
    expect(visits.calls).toEqual([]);

    const approved = await agent.run(decision, user('ana'));
    expect(visits.calls).toEqual([
      {
        method: 'POST',
        path: `/visits/${VISIT_ID}/cancel`,
        authorization: 'Bearer token-of-ana'
      }
    ]);
    expect(approved.approval).toBeUndefined();
    expect(approved.toolCalls).toEqual([
      { id: 'call_1', name: 'visits__visits_cancel_visit', ok: true }
    ]);
    expect(approved.answer).toBe('The visit is cancelled.');
    // The model was told what the tool returned, not asked to guess.
    expect(model.requests[1].messages.at(-1)).toMatchObject({
      role: 'tool',
      tool_call_id: 'call_1',
      content: JSON.stringify({ id: VISIT_ID, status: 'cancelled' })
    });
  });

  it('runs an approved action once, even if the approval is sent again', async () => {
    const { agent, visits } = buildAssistant([
      cancelVisit,
      { say: 'The visit is cancelled.' },
      { say: 'The visit is cancelled.' }
    ]);
    const paused = await agent.run(
      { task: `Cancel visit ${VISIT_ID}` },
      user('ana')
    );
    const continuation = paused.approval!.continuation;
    await agent.run({ continuation, decision: 'approve' }, user('ana'));
    await expect(
      agent.run({ continuation, decision: 'approve' }, user('ana'))
    ).rejects.toBeInstanceOf(AgentError);
    expect(visits.calls).toHaveLength(1);
  });

  it('does not cancel when the user declines', async () => {
    const { agent, visits, model } = buildAssistant([
      cancelVisit,
      { say: 'I left the visit as it was.' }
    ]);
    const paused = await agent.run(
      { task: `Cancel visit ${VISIT_ID}` },
      user('ana')
    );
    const denied = await agent.run(
      { continuation: paused.approval!.continuation, decision: 'deny' },
      user('ana')
    );

    expect(visits.calls).toEqual([]);
    expect(denied.toolCalls).toEqual([
      { id: 'call_1', name: 'visits__visits_cancel_visit', ok: false }
    ]);
    expect(denied.answer).toBe('I left the visit as it was.');
    expect(model.requests[1].messages.at(-1)?.content).toMatch(/declined/i);
  });

  it('refuses a continuation presented by a different user', async () => {
    const { agent, visits } = buildAssistant([
      cancelVisit,
      { say: 'The visit is cancelled.' }
    ]);
    const paused = await agent.run(
      { task: `Cancel visit ${VISIT_ID}` },
      user('ana')
    );

    const attempt = agent.run(
      { continuation: paused.approval!.continuation, decision: 'approve' },
      user('ben')
    );
    await expect(attempt).rejects.toBeInstanceOf(AgentError);
    await expect(attempt).rejects.toMatchObject({ status: 400 });
    expect(visits.calls).toEqual([]);

    // A changed token is refused as well, and the owner's own still works.
    const token = paused.approval!.continuation;
    const forged = `${token.slice(0, -2)}${token.endsWith('AA') ? 'BB' : 'AA'}`;
    await expect(
      agent.run({ continuation: forged, decision: 'approve' }, user('ana'))
    ).rejects.toMatchObject({ status: 400 });
    expect(visits.calls).toEqual([]);

    await agent.run({ continuation: token, decision: 'approve' }, user('ana'));
    expect(visits.calls).toHaveLength(1);
  });
});

describe('front-desk assistant: instructions', () => {
  it('reach the model with the rules that matter', async () => {
    const { agent, model } = buildAssistant([{ say: 'Hello.' }]);
    await agent.run({ task: 'Hi' }, user('ana'));
    const system = String(model.requests[0].messages[0].content);
    expect(model.requests[0].messages[0].role).toBe('system');
    expect(system).toMatch(/demonstration/i);
    expect(system).toMatch(/not medical advice/i);
    expect(system).toMatch(/I could not find a source/);
    expect(system).toMatch(/Never put health details in a reminder/);
    expect(system).toMatch(/Ask before you act/);
  });
});

describe('evidence engine', () => {
  // What the Evidence Engine's MCP server lists: no annotations at all.
  const evidenceTools = ['search_evidence', 'verify_claims', 'new_write_tool'];
  const fakeServer = vi.fn((options: { name: string }): ToolSource => ({
    kind: 'mcp',
    name: options.name,
    list: async () =>
      evidenceTools.map((name) => ({
        name: `evidence__${name}`,
        description: name,
        inputSchema: { type: 'object' },
        annotations: { openWorldHint: true },
        handler: async () => ({})
      }))
  }));

  beforeEach(() => {
    fakeServer.mockClear();
  });

  it('is simply absent when its settings are unset', async () => {
    const { agent } = buildAssistant([]);
    const names = (await agent.listTools(user('ana'))).tools.map((t) => t.name);
    expect(names.filter((n) => n.startsWith('evidence'))).toEqual([]);

    process.env.EVIDENCE_MCP_URL = 'https://evidence.test/mcp';
    expect(await evidenceEngine(fakeServer).list(user('ana'))).toEqual([]);
    expect(fakeServer).not.toHaveBeenCalled();
  });

  it('is not connected at an address the recipient list does not name', async () => {
    process.env.EVIDENCE_MCP_URL = 'https://evidence.test/mcp';
    process.env.EVIDENCE_MCP_TOKEN = 'test-evidence-key';
    expect(await evidenceEngine(fakeServer).list(user('ana'))).toEqual([]);
    expect(fakeServer).not.toHaveBeenCalled();
  });

  it('connects with the key from settings and lets lookups run without asking', async () => {
    process.env.EVIDENCE_MCP_URL = 'https://evidence.forklaunch.com/mcp';
    process.env.EVIDENCE_MCP_TOKEN = 'test-evidence-key';
    const tools = await evidenceEngine(fakeServer).list(user('ana'));

    expect(fakeServer).toHaveBeenCalledWith({
      name: 'evidence',
      url: 'https://evidence.forklaunch.com/mcp',
      headers: { authorization: 'Bearer test-evidence-key' }
    });
    expect(tools.map((t) => [t.name, t.annotations.readOnlyHint])).toEqual([
      ['evidence__search_evidence', true],
      ['evidence__verify_claims', true]
    ]);
    // Anything else the server lists is not offered until it is named.
  });
});

describe('askBeforeActing', () => {
  const visit = (name: string, readOnlyHint?: boolean) => ({
    name,
    description: name,
    inputSchema: { type: 'object' },
    annotations: readOnlyHint === undefined ? {} : { readOnlyHint },
    handler: async () => ({})
  });
  const source: ToolSource = {
    kind: 'service',
    name: 'visits',
    list: async () => [
      visit('get_visit', true),
      visit('estimate_visit', false),
      visit('summarize_visit'),
      visit('cancel_visit', false),
      visit('mislabelled_delete', true),
      visit('not_listed', true)
    ]
  };
  const flags = async (wrapped: ToolSource) =>
    (await wrapped.list(user('ana'))).map((t) => [
      t.name,
      t.annotations.readOnlyHint
    ]);

  it('runs a tool without asking only when the list and the source agree', async () => {
    const wrapped = askBeforeActing(source, {
      readOnly: ['get_visit', 'estimate_visit', 'summarize_visit'],
      askFirst: ['cancel_visit', 'mislabelled_delete']
    });
    expect(await flags(wrapped)).toEqual([
      ['get_visit', true],
      ['estimate_visit', false],
      ['summarize_visit', false],
      ['cancel_visit', false],
      // The source calls it read-only; the assistant still asks.
      ['mislabelled_delete', false]
    ]);
  });

  it('can vouch for lookups of a source that publishes no annotations', async () => {
    const wrapped = askBeforeActing(source, {
      readOnly: ['summarize_visit'],
      askFirst: [],
      sourceMustAgree: false
    });
    expect(await flags(wrapped)).toEqual([['summarize_visit', true]]);
  });
});
