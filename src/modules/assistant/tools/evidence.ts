import { outboundRequestHeaders } from '@launch-clinic/monitoring';
import { mcpServer, type ToolSource } from '@forklaunch/core/agent';
import {
  assertRecipientApproved,
  assertRecipientEndpoint
} from '@launch-clinic/core';
import { askBeforeActing } from './approvals';

// The Evidence Engine's tools only look things up, but it publishes no MCP
// annotations, so the ones that may run without asking are named here. Any
// other tool it lists is not offered to the model.
const EVIDENCE_LOOKUPS = [
  'evidence__search_evidence',
  'evidence__verify_claims',
  'evidence__get_article',
  'evidence__get_passages'
];

/**
 * The ForkLaunch Evidence Engine, an external MCP server: ranked sources for
 * clinical questions (`search_evidence`) and a check that each sentence is
 * supported by the source it cites (`verify_claims`).
 *
 * Settings: `EVIDENCE_MCP_URL` (the server's `/mcp` address) and
 * `EVIDENCE_MCP_TOKEN` (its key, sent as a bearer token). When either is
 * unset the assistant simply has no evidence tools.
 */
/** Logs, through the service logger, why the evidence tools are off. */
async function reportDisabled(error: unknown): Promise<void> {
  const reason = error instanceof Error ? error.name : 'error';
  try {
    const { ci, tokens } = await import('../bootstrapper');
    ci.resolve(tokens.OtelCollector).warn('Evidence tools disabled', {
      recipient: 'forklaunch-evidence-engine',
      reason
    });
  } catch (loggerUnavailable) {
    // Outside a configured service (unit tests) there is no service logger.
    process.emitWarning(`Evidence tools disabled: ${reason}`, {
      detail:
        loggerUnavailable instanceof Error ? loggerUnavailable.message : undefined
    });
  }
}

/**
 * Headers for each connection to the evidence server. The framework opens a
 * connection per lookup and reads these then, so every lookup carries the
 * trace context and request id of the assistant task it belongs to.
 */
export function evidenceHeaders(token: string): Record<string, string | undefined> {
  const headers: Record<string, string | undefined> = {
    authorization: `Bearer ${token}`
  };
  for (const name of ['traceparent', 'tracestate', 'x-correlation-id', 'x-request-id']) {
    Object.defineProperty(headers, name, {
      enumerable: true,
      get: () => outboundRequestHeaders()[name]
    });
  }
  return headers;
}

export function evidenceEngine(
  connect: typeof mcpServer = mcpServer
): ToolSource {
  let connected: { key: string; source: ToolSource } | undefined;
  return {
    kind: 'mcp',
    name: 'evidence',
    list: async (context, options) => {
      // Optional settings: read with `|| ''` so a release does not require them.
      const url = process.env.EVIDENCE_MCP_URL || '';
      const token = process.env.EVIDENCE_MCP_TOKEN || '';
      if (!url || !token) return [];
      // Questions the assistant searches with can carry health information,
      // so the evidence server must be a listed recipient, approved for it,
      // at one of its listed hosts. Otherwise the assistant has no evidence
      // tools rather than sending them elsewhere.
      try {
        assertRecipientApproved('forklaunch-evidence-engine', 'phi');
        assertRecipientEndpoint('forklaunch-evidence-engine', url);
      } catch (error) {
        await reportDisabled(error);
        return [];
      }
      const key = `${url}\n${token}`;
      if (connected?.key !== key) {
        connected = {
          key,
          source: askBeforeActing(
            connect({
              name: 'evidence',
              url,
              headers: evidenceHeaders(token)
            }),
            { readOnly: EVIDENCE_LOOKUPS, askFirst: [], sourceMustAgree: false }
          )
        };
      }
      return connected.source.list(context, options);
    }
  };
}
