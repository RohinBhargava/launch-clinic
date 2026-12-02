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

/** Every field of the result: for tools whose results carry no record data. */
export const ALL_FIELDS = '*' as const;

/**
 * The fields each tool may pass back to the model, by tool name, for every
 * tool source the assistant uses: an allowlist, so a field added to a
 * response later stays out until it is named here, and a tool not named here
 * passes nothing back.
 */
export const ALLOWED_FIELDS: Record<string, readonly string[] | typeof ALL_FIELDS> = {
  visits__patients_list_patients: PATIENT_FIELDS,
  visits__patients_get_patient: PATIENT_FIELDS,
  visits__patients_create_patient: PATIENT_FIELDS,
  visits__visits_list_visits: VISIT_FIELDS,
  visits__visits_list_patient_visits: VISIT_FIELDS,
  visits__visits_get_visit: VISIT_FIELDS,
  visits__visits_create_visit: VISIT_FIELDS,
  visits__visits_cancel_visit: VISIT_FIELDS,
  visits__visits_complete_visit: VISIT_FIELDS,
  // The summary is what this tool was asked to produce.
  visits__visits_summarize_visit: [...VISIT_FIELDS, 'summary'],
  visits__visits_estimate_visit: ['visitId', 'estimateCents', 'lines'],
  visits__visits_send_visit_reminder: ['visitId', 'queued', 'channels'],
  visits__clinic_profile_get_clinic: ['name', 'timezone', 'configured'],
  // The assistant's own clock.
  current_time: ['now'],
  // Published literature from the evidence engine: no clinic records.
  evidence__search_evidence: ALL_FIELDS,
  evidence__verify_claims: ALL_FIELDS,
  evidence__get_article: ALL_FIELDS,
  evidence__get_passages: ALL_FIELDS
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

/**
 * Wraps a tool source so every tool's results keep only their allowed
 * fields. A tool with no entry passes nothing back to the model.
 */
export function minimumNecessary(
  source: ToolSource,
  allowed: Record<string, readonly string[] | typeof ALL_FIELDS> = ALLOWED_FIELDS
): ToolSource {
  return {
    ...source,
    list: async (context, options) =>
      (await source.list(context, options)).map((tool) => {
        const fields = allowed[tool.name];
        if (fields === ALL_FIELDS) return tool;
        const keep = new Set(fields ?? []);
        return {
          ...tool,
          handler: async (input, toolContext) =>
            keepOnly(await tool.handler(input, toolContext), keep)
        };
      })
  };
}
