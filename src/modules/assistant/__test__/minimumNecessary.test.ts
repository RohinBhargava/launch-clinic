import { describe, expect, it } from 'vitest';
import type { ToolSource } from '@forklaunch/core/agent';
import { minimumNecessary } from '../tools/minimumNecessary';

const source = (result: unknown): ToolSource => ({
  kind: 'service',
  name: 'visits',
  list: async () => [
    {
      name: 'visits__visits_get_visit',
      description: 'Get a visit',
      inputSchema: { type: 'object' },
      annotations: { readOnlyHint: true },
      handler: async () => result
    },
    {
      name: 'visits__clinic_profile_get_clinic',
      description: 'Get the clinic',
      inputSchema: { type: 'object' },
      annotations: { readOnlyHint: true },
      handler: async () => result
    }
  ]
});

describe('assistant tools pass only the fields the task needs', () => {
  const visit = {
    id: 'v1',
    patientId: 'p1',
    patientName: 'Ada Lovelace',
    scheduledAt: '2026-12-02T10:00:00Z',
    status: 'scheduled',
    reason: 'Follow-up',
    clinicianNote: 'Patient reports chest pain',
    codes: [{ code: 'R07.9' }],
    summary: 'Two sentences',
    newlyAddedField: 'anything'
  };
  const patient = {
    id: 'p1',
    name: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '+12025550143',
    dateOfBirth: '1815-12-10',
    notes: 'Allergic to penicillin',
    emailReminders: true,
    smsReminders: false,
    remindersConsentSource: 'registration'
  };

  it('keeps a visit to who and when: no reason, note, codes or summary', async () => {
    const [getVisit] = await minimumNecessary(source(visit)).list({} as never);
    expect(await getVisit.handler({}, {} as never)).toEqual({
      id: 'v1',
      patientId: 'p1',
      patientName: 'Ada Lovelace',
      scheduledAt: '2026-12-02T10:00:00Z',
      status: 'scheduled'
    });
  });

  it('keeps a patient to name and reminder choices: no contact details, birth date or notes', async () => {
    const patientSource: ToolSource = {
      kind: 'service',
      name: 'visits',
      list: async () => [
        {
          name: 'visits__patients_get_patient',
          description: 'Get a patient',
          inputSchema: { type: 'object' },
          annotations: { readOnlyHint: true },
          handler: async () => [patient]
        }
      ]
    };
    const [getPatient] = await minimumNecessary(patientSource).list({} as never);
    expect(await getPatient.handler({}, {} as never)).toEqual([
      { id: 'p1', name: 'Ada Lovelace', emailReminders: true, smsReminders: false }
    ]);
  });

  it('keeps the clinic profile to its own fields', async () => {
    const [, getClinic] = await minimumNecessary(source({ ...visit, name: 'Maple', timezone: 'UTC', configured: true })).list({} as never);
    expect(await getClinic.handler({}, {} as never)).toEqual({
      name: 'Maple',
      timezone: 'UTC',
      configured: true
    });
  });

  it('passes nothing back from a tool the allowlist does not name', async () => {
    const unknown: ToolSource = {
      kind: 'local',
      name: 'assistant',
      list: async () => [
        {
          name: 'new_tool',
          description: 'A tool added later',
          inputSchema: { type: 'object' },
          annotations: { readOnlyHint: true },
          handler: async () => ({ patientName: 'Ada Lovelace' })
        }
      ]
    };
    const [tool] = await minimumNecessary(unknown).list({} as never);
    expect(await tool.handler({}, {} as never)).toEqual({});
  });

  it('every tool source the assistant uses goes through the filter', async () => {
    const { toolSources } = await import('../agent.config');
    const { ALLOWED_FIELDS } = await import('../tools/minimumNecessary');
    const sources = toolSources();
    const unfiltered = sources.filter(
      (candidate) => !candidate.list.toString().includes('keepOnly')
    );
    expect(unfiltered).toEqual([]);
    expect(Object.keys(ALLOWED_FIELDS)).toContain('current_time');
  });
});
