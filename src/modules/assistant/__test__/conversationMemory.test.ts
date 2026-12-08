import { afterEach, describe, expect, it, vi } from 'vitest';
import { FieldEncryptor } from '@forklaunch/core/persistence';
import {
  conversationScope,
  MAX_MEMORY_TOKEN_LENGTH,
  modelHistory,
  streamAnswer,
  readConversation,
  withConversation,
  writeConversation
} from '../domain/utils/conversationMemory';

const signedIn = {
  sub: 'desk',
  sessionId: 'session-1',
  activeOrganizationId: 'maple'
};
const scope = conversationScope(signedIn);
const cipher = () =>
  new FieldEncryptor('synthetic-clinic-conversation-key-long-enough');

describe('clinic assistant memory', () => {
  afterEach(() => vi.useRealTimers());

  it('sends the previous exchange ahead of a follow-up and leaves tool calls and system instructions in place', () => {
    const token = writeConversation(
      scope,
      { messages: [] },
      { task: 'When is Juniper’s appointment?' },
      'Tuesday at noon.',
      cipher
    );
    expect(token).toBeTruthy();
    expect(token).not.toContain('Juniper');
    const history = readConversation(scope, token, cipher);
    const messages = [
      { role: 'system' as const, content: 'Ask for approval before a change.' },
      { role: 'user' as const, content: 'Which day was that?' },
      { role: 'tool' as const, content: 'A fresh lookup', tool_call_id: '1' }
    ];
    expect(
      withConversation({ model: 'test', messages }, history.messages).messages
    ).toEqual([
      messages[0],
      { role: 'user', content: 'When is Juniper’s appointment?' },
      { role: 'assistant', content: 'Tuesday at noon.' },
      messages[1],
      messages[2]
    ]);
    expect(messages).toHaveLength(3);
  });

  it('rejects a forged, expired, wrong-user, wrong-session or wrong-clinic transcript', () => {
    vi.useFakeTimers();
    const token = writeConversation(
      scope,
      { messages: [] },
      { task: 'Remember maple.' },
      'Okay.',
      cipher
    )!;
    for (const changed of [
      { sub: 'another' },
      { sessionId: 'other' },
      { activeOrganizationId: 'harbor' }
    ]) {
      expect(
        readConversation(
          conversationScope({ ...signedIn, ...changed }),
          token,
          cipher
        )
      ).toEqual({ messages: [] });
    }
    expect(
      conversationScope({ ...signedIn, activeOrganizationId: '' })
    ).toBeUndefined();
    expect(
      readConversation(scope, token.slice(0, -7) + 'garbled', cipher)
    ).toEqual({ messages: [] });
    vi.advanceTimersByTime(2 * 60 * 60 * 1000 + 1);
    expect(readConversation(scope, token, cipher)).toEqual({ messages: [] });
  });

  it('resumes exactly the matching approval without repeating its task or previous decisions', () => {
    const before = {
      messages: [
        { role: 'user' as const, content: 'Who is coming in?' },
        { role: 'assistant' as const, content: 'Juniper.' }
      ]
    };
    const request = { task: 'Remind them.' };
    const first = 'first-approval';
    const afterAsk = readConversation(
      scope,
      writeConversation(scope, before, request, null, cipher, first),
      cipher
    );
    const decision = { decision: 'approve' as const, continuation: first };
    expect(modelHistory(afterAsk, decision)).toEqual(before.messages);
    expect(
      modelHistory(afterAsk, { ...decision, continuation: 'other-approval' })
    ).toEqual([]);
    expect(
      modelHistory(
        readConversation(
          conversationScope({ ...signedIn, sessionId: 'next' }),
          writeConversation(scope, before, request, null, cipher, first),
          cipher
        ),
        decision
      )
    ).toEqual([]);
    const second = 'next-approval';
    const next = readConversation(
      scope,
      writeConversation(scope, afterAsk, decision, null, cipher, second),
      cipher
    );
    const deny = { decision: 'deny' as const, continuation: second };
    expect(modelHistory(next, deny)).toEqual(before.messages);
    expect(modelHistory(next, decision)).toEqual([]);
    const done = readConversation(
      scope,
      writeConversation(
        scope,
        next,
        deny,
        'Left the appointment unchanged.',
        cipher
      ),
      cipher
    );
    expect(modelHistory(done, { task: 'What happened?' })).toEqual([
      ...before.messages,
      { role: 'user', content: request.task },
      { role: 'user', content: 'I approved the pending action.' },
      { role: 'user', content: 'I declined the pending action.' },
      { role: 'assistant', content: 'Left the appointment unchanged.' }
    ]);
  });

  it('preserves intervening messages when an older approval is decided', () => {
    const older = { continuation: 'older', decision: 'deny' as const };
    const current = {
      messages: [
        { role: 'user' as const, content: 'The newer question.' },
        { role: 'assistant' as const, content: 'The newer answer.' }
      ]
    };
    expect(modelHistory(current, older)).toEqual([]);
    const answered = readConversation(
      scope,
      writeConversation(
        scope,
        current,
        older,
        'The change was declined.',
        cipher
      ),
      cipher
    );
    expect(answered.messages.slice(0, 2)).toEqual(current.messages);
    expect(modelHistory(answered, { task: 'Tell me more.' })).toEqual(
      answered.messages
    );
  });

  it('retains only final streamed text and no tool preamble for a pending approval', () => {
    let answer = streamAnswer('', { type: 'delta', text: 'I will look.' });
    answer = streamAnswer(answer, {
      type: 'tool_call',
      id: 'read',
      name: 'lookup',
      arguments: {}
    });
    answer = streamAnswer(answer, {
      type: 'tool_result',
      id: 'read',
      ok: true,
      summary: 'ok'
    });
    expect(streamAnswer(answer, { type: 'delta', text: 'Tuesday.' })).toBe(
      'Tuesday.'
    );
    expect(
      streamAnswer('preliminary', {
        type: 'approval_required',
        id: 'write',
        name: 'book',
        arguments: {},
        annotations: {},
        continuation: 'pause'
      })
    ).toBe('');
  });

  it('bounds the token even with multibyte content and removes older turns', () => {
    let token: string | undefined;
    for (let i = 0; i < 12; i++) {
      token = writeConversation(
        scope,
        readConversation(scope, token, cipher),
        { task: 'Visit ' + i },
        '🩺'.repeat(4000),
        cipher
      );
      expect(token!.length).toBeLessThan(MAX_MEMORY_TOKEN_LENGTH);
    }
    const { messages } = readConversation(scope, token, cipher);
    expect(messages).toContainEqual({ role: 'user', content: 'Visit 11' });
    expect(messages).not.toContainEqual({ role: 'user', content: 'Visit 0' });
  });
});
