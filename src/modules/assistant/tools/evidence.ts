import { mcpServer, type ToolSource } from '@forklaunch/core/agent';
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
