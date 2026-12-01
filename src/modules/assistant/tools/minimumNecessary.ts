import type { ToolSource } from '@forklaunch/core/agent';

/**
 * Fields a tool's result may not carry to the model, by tool name. The
 * front-desk assistant books, cancels and reminds; it does not need the
 * clinician's note, the diagnosis and procedure codes, or the patient's
 * free-text notes, so they never reach the model provider.
 */
export const WITHHELD_FIELDS: Record<string, readonly string[]> = {
  visits__visits_get_visit: ['clinicianNote', 'codes', 'summary'],
  visits__visits_list_visits: ['clinicianNote', 'codes', 'summary'],
  visits__patients_get_patient: ['notes', 'dateOfBirth'],
  visits__patients_list_patients: ['notes', 'dateOfBirth']
};

function withhold(value: unknown, fields: ReadonlySet<string>): unknown {
  if (Array.isArray(value)) return value.map((item) => withhold(item, fields));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => !fields.has(key))
      .map(([key, entry]) => [key, withhold(entry, fields)])
  );
}

/** Wraps a tool source so each listed tool's results lose the withheld fields. */
export function minimumNecessary(
  source: ToolSource,
  withheld: Record<string, readonly string[]> = WITHHELD_FIELDS
): ToolSource {
  return {
    ...source,
    list: async (context, options) =>
      (await source.list(context, options)).map((tool) => {
        const fields = withheld[tool.name];
        if (!fields) return tool;
        const drop = new Set(fields);
        return {
          ...tool,
          handler: async (input, toolContext) =>
            withhold(await tool.handler(input, toolContext), drop)
        };
      })
  };
}
