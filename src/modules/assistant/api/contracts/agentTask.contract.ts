import { optional, string } from '@launch-clinic/core';
import { MAX_MEMORY_TOKEN_LENGTH } from '../../domain/utils/conversationMemory';

// The framework seals the in-flight model/tool transcript into the continuation.
export const MAX_CONTINUATION_LENGTH = 256 * 1024;
export const agentTaskBody = {
  task: optional(string.max(4000)),
  memory: optional(string.max(MAX_MEMORY_TOKEN_LENGTH)),
  continuation: optional(string.max(MAX_CONTINUATION_LENGTH)),
  decision: optional(string.max(64))
};

// Allow both encrypted values and the surrounding JSON through the agent router.
export const agentJsonLimit =
  MAX_CONTINUATION_LENGTH + MAX_MEMORY_TOKEN_LENGTH + 32 * 1024;
