import { mcpServer, type ToolSource } from '@forklaunch/core/agent';
import { assertRecipientApproved } from '@launch-clinic/core';
import { askBeforeActing } from './approvals';

/** The evidence server must be reached over TLS, except on this machine. */
function evidenceUrlAllowed(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname))
    );
  } catch {
    return false;
  }
}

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
      // so the evidence server must be a listed recipient approved for it.
      assertRecipientApproved('forklaunch-evidence-engine', 'phi');
      if (!evidenceUrlAllowed(url)) {
        throw new Error('EVIDENCE_MCP_URL must be an https:// address');
      }
      const key = `${url}\n${token}`;
      if (connected?.key !== key) {
        connected = {
          key,
          source: askBeforeActing(
            connect({
              name: 'evidence',
              url,
              headers: { authorization: `Bearer ${token}` }
            }),
            { readOnly: EVIDENCE_LOOKUPS, askFirst: [], sourceMustAgree: false }
          )
        };
      }
      return connected.source.list(context, options);
    }
  };
}
