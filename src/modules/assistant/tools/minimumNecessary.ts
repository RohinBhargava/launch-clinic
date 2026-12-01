import type { ToolSource } from '@forklaunch/core/agent';

// What a front-desk assistant needs to find people, book, cancel, complete
// and remind: who and when, never contact details, dates of birth, notes,
// clinician notes, codes or the reason for the visit.
const PATIENT_FIELDS = [
  'id',
  'name',
  'birthYear',
  'emailReminders',
  'smsReminders'
] as const;
const VISIT_FIELDS = [
  'id',
  'patientId',
  'patientName',
  'scheduledAt',
  'visitType',
  'durationMinutes',
  'status',
  'estimateCents',
  'reminderSentAt',
  'summaryStatus'
] as const;

/**
 * The fields each visits tool may pass back to the model, by tool name: an
 * allowlist, so a field added to a visits response later stays out until it
 * is named here. Tools not listed return their own narrow shapes (clinic
 * name and time zone, an estimate, a queued reminder) and pass through.
 */
export const ALLOWED_FIELDS: Record<string, readonly string[]> = {
  visits__patients_list_patients: PATIENT_FIELDS,
  visits__patients_get_patient: PATIENT_FIELDS,
  visits__patients_create_patient: PATIENT_FIELDS,
  visits__visits_list_visits: VISIT_FIELDS,
  visits__visits_get_visit: VISIT_FIELDS,
  visits__visits_create_visit: VISIT_FIELDS,
  visits__visits_cancel_visit: VISIT_FIELDS,
  visits__visits_complete_visit: VISIT_FIELDS,
  // The summary is what this tool was asked to produce.
  visits__visits_summarize_visit: [...VISIT_FIELDS, 'summary']
};

/** Keeps only the allowed fields of an object, or of each object in a list. */
export function keepOnly(value: unknown, fields: ReadonlySet<string>): unknown {
  if (Array.isArray(value)) return value.map((item) => keepOnly(item, fields));
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(([key]) =>
      fields.has(key)
    )
  );
}

/** Wraps a tool source so each listed tool's results keep only their allowed fields. */
export function minimumNecessary(
  source: ToolSource,
  allowed: Record<string, readonly string[]> = ALLOWED_FIELDS
): ToolSource {
  return {
    ...source,
    list: async (context, options) =>
      (await source.list(context, options)).map((tool) => {
        const fields = allowed[tool.name];
        if (!fields) return tool;
        const keep = new Set(fields);
        return {
          ...tool,
          handler: async (input, toolContext) =>
            keepOnly(await tool.handler(input, toolContext), keep)
        };
      })
  };
}
