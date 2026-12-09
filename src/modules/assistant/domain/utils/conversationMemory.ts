import { createHash } from 'node:crypto';
import { FieldEncryptor } from '@forklaunch/core/persistence';
import type { AgentEvent, AgentTaskRequest } from '@forklaunch/core/agent';
import type { GatewayChatRequest } from '@forklaunch/core/http';

export type ChatMessage = { role: 'user' | 'assistant'; content: string };
export type Conversation = {
  messages: ChatMessage[];
  pending?: { tag: string; priorCount: number };
};
const approvalTag = (continuation: string) =>
  createHash('sha256').update(continuation).digest('hex');

export const MAX_MEMORY_TOKEN_LENGTH = 32_768;
const MAX_MESSAGES = 16;
const MAX_HISTORY_BYTES = 12_000;
const IDLE_TTL_MS = 2 * 60 * 60 * 1000;

export function conversationScope(session?: {
  sub?: unknown;
  sessionId?: unknown;
  activeOrganizationId?: unknown;
}): string | undefined {
  const ids = [session?.sub, session?.sessionId, session?.activeOrganizationId];
  if (ids.some((id) => typeof id !== 'string' || !id)) return undefined;
  return JSON.stringify(['launch-clinic:assistant:chat:v1', ...ids]);
}

/** Only the clinic's signed-in session can open this tab's encrypted transcript. */
export function readConversation(
  scope: string | undefined,
  token: string | undefined,
  cipher = () => FieldEncryptor.fromEnv()
): Conversation {
  if (
    !scope ||
    !token ||
    token.length > MAX_MEMORY_TOKEN_LENGTH ||
    !/^v[23]:/.test(token)
  )
    return { messages: [] };
  try {
    const text = cipher().decrypt(token, scope);
    if (!text) return { messages: [] };
    const envelope = JSON.parse(text);
    if (
      envelope.version !== 1 ||
      !(envelope.expiresAt > Date.now()) ||
      !Array.isArray(envelope.messages) ||
      envelope.messages.length > MAX_MESSAGES
    )
      return { messages: [] };
    if (
      !envelope.messages.every(
        (m: ChatMessage) =>
          m &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string'
      )
    )
      return { messages: [] };
    const pending = envelope.pending;
    if (
      pending &&
      (typeof pending.tag !== 'string' ||
        !Number.isInteger(pending.priorCount) ||
        pending.priorCount < 0 ||
        pending.priorCount > envelope.messages.length)
    )
      return { messages: [] };
    return { messages: envelope.messages, pending };
  } catch {
    // Malformed, expired-key and other-session tokens all open an empty chat.
    return { messages: [] };
  }
}

export function writeConversation(
  scope: string | undefined,
  previous: Conversation,
  request: AgentTaskRequest,
  answer: string | null,
  cipher = () => FieldEncryptor.fromEnv(),
  awaiting?: string
): string | undefined {
  if (!scope) return undefined;
  const resumed =
    'continuation' in request &&
    previous.pending?.tag === approvalTag(request.continuation);
  const messages = [...previous.messages];
  // A different pending action can still be decided. Keep the visible history,
  // but give its resumed model only the context bound to its own continuation.
  let priorCount =
    'task' in request
      ? messages.length
      : resumed && previous.pending
        ? previous.pending.priorCount
        : 0;
  const before = messages.length;
  if ('task' in request) messages.push({ role: 'user', content: request.task });
  else
    messages.push({
      role: 'user',
      content:
        request.decision === 'approve'
          ? 'I approved the pending action.'
          : 'I declined the pending action.'
    });
  if (answer) messages.push({ role: 'assistant', content: answer });
  // Trim a single long turn as well as the oldest whole messages. Limits are
  // measured after JSON escaping so even multibyte text fits the wire schema.
  for (const message of messages.slice(before)) {
    while (Buffer.byteLength(JSON.stringify(message)) > MAX_HISTORY_BYTES / 2) {
      message.content = message.content.slice(
        0,
        Math.floor(message.content.length * 0.8)
      );
    }
  }
  while (
    messages.length > MAX_MESSAGES ||
    Buffer.byteLength(JSON.stringify(messages)) > MAX_HISTORY_BYTES
  ) {
    messages.shift();
    priorCount = Math.max(0, priorCount - 1);
  }
  const envelope = {
    version: 1,
    expiresAt: Date.now() + IDLE_TTL_MS,
    messages,
    ...(awaiting ? { pending: { tag: approvalTag(awaiting), priorCount } } : {})
  };
  return cipher().encrypt(JSON.stringify(envelope), scope) ?? undefined;
}

// The continuation restores the task's own user/tool messages. Add only
// messages from before that exact pending task, even across several approvals.
export function modelHistory(
  conversation: Conversation,
  request: AgentTaskRequest
): ChatMessage[] {
  if ('task' in request) return conversation.messages;
  const pending = conversation.pending;
  return pending?.tag === approvalTag(request.continuation)
    ? conversation.messages.slice(0, pending.priorCount)
    : [];
}

export function streamAnswer(answer: string, event: AgentEvent): string {
  if (event.type === 'tool_call' || event.type === 'approval_required')
    return '';
  return event.type === 'delta' ? answer + event.text : answer;
}

/** Preserve the agent's system instructions and the native user/assistant roles. */
export function withConversation(
  request: GatewayChatRequest,
  history: ChatMessage[]
): GatewayChatRequest {
  if (!history.length) return request;
  const firstUser = request.messages.findIndex(
    (message) => message.role === 'user'
  );
  if (firstUser < 0) return request;
  return {
    ...request,
    messages: [
      ...request.messages.slice(0, firstUser),
      ...history,
      ...request.messages.slice(firstUser)
    ]
  };
}
