import type { AgentTool, ToolSource } from '@forklaunch/core/agent';

/**
 * Decides, by name, what the assistant may do with a source's tools.
 *
 * The framework pauses every tool that is not annotated `readOnlyHint: true`
 * and returns a sealed approval request for the user. This only sets that
 * annotation:
 *
 * - `readOnly` tools run without asking;
 * - `askFirst` tools wait for the user's approval;
 * - a tool named in neither list is not offered to the model at all, so a
 *   route or tool added later does nothing until someone lists it here.
 *
 * By default the source must agree before a tool runs without asking: a
 * `readOnly` tool that the source does not itself report read-only (for an
 * app service, anything but a GET route) asks first. Pass
 * `sourceMustAgree: false` for a source that publishes no annotations, and
 * list only tools that look things up.
 */
export function askBeforeActing(
  source: ToolSource,
  policy: { readOnly: string[]; askFirst: string[]; sourceMustAgree?: boolean }
): ToolSource {
  const readOnly = new Set(policy.readOnly);
  const askFirst = new Set(policy.askFirst);
  const sourceMustAgree = policy.sourceMustAgree ?? true;
  return {
    kind: source.kind,
    name: source.name,
    list: async (context, options) => {
      const tools: AgentTool[] = [];
      for (const tool of await source.list(context, options)) {
        if (!readOnly.has(tool.name) && !askFirst.has(tool.name)) continue;
        const runsWithoutAsking =
          readOnly.has(tool.name) &&
          (!sourceMustAgree || tool.annotations.readOnlyHint === true);
        tools.push({
          ...tool,
          annotations: { ...tool.annotations, readOnlyHint: runsWithoutAsking }
        });
      }
      return tools;
    }
  };
}
