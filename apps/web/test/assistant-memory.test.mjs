import assert from 'node:assert/strict';
import { test } from 'node:test';
import { assistantMemoryKey, openAssistantMemory } from '../src/assistantMemory.ts';

const key = (clinic = 'maple', user = 'alice', session = 'session-a') =>
  assistantMemoryKey(session, user, clinic);

test('only a complete session, user and clinic can restore its own tab memory', (t) => {
  const stored = new Map();
  const storage = {
    getItem: k => stored.get(k) ?? null,
    setItem: (k, v) => stored.set(k, v),
    removeItem: k => stored.delete(k),
  };
  t.after(() => { delete globalThis.window; });
  globalThis.window = { sessionStorage: storage };
  const chat = openAssistantMemory(key());
  assert.equal(chat.token, undefined);
  chat.replace('opaque-server-envelope');
  assert.deepEqual([...stored.values()], ['opaque-server-envelope']);
  assert.equal(openAssistantMemory(key()).token, chat.token);
  assert.equal(openAssistantMemory(key('harbor')).token, undefined);
  assert.equal(openAssistantMemory(key('maple', 'bob')).token, undefined);
  assert.equal(openAssistantMemory(key('maple', 'alice', 'new-sandbox')).token, undefined);
  for (const scope of [[null, 'u', 'c'], ['s', null, 'c'], ['s', 'u', null]]) {
    assert.equal(assistantMemoryKey(...scope), null);
  }
  chat.replace(undefined);
  assert.equal(stored.size, 0);
});

test('blocked session storage still allows an in-memory follow-up', (t) => {
  t.after(() => { delete globalThis.window; });
  globalThis.window = { get sessionStorage() { throw new Error('blocked by browser'); } };
  const chat = openAssistantMemory(key());
  chat.replace('opaque-next-turn');
  assert.equal(chat.token, 'opaque-next-turn');
  assert.equal(openAssistantMemory(key()).token, undefined);
});
