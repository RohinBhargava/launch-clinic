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

describe('minimumNecessary', () => {
  const visit = {
    id: 'v1',
    scheduledAt: '2026-12-02T10:00:00Z',
    reason: 'Follow-up',
    clinicianNote: 'Patient reports chest pain',
    codes: [{ code: 'R07.9' }],
    summary: 'Two sentences'
  };

  it('withholds the clinical fields a front-desk task does not need', async () => {
    const [getVisit] = await minimumNecessary(source(visit)).list({} as never);
    const result = await getVisit.handler({}, {} as never);
    expect(result).toEqual({
      id: 'v1',
      scheduledAt: '2026-12-02T10:00:00Z',
      reason: 'Follow-up'
    });
  });

  it('leaves other tools alone', async () => {
    const [, getClinic] = await minimumNecessary(source(visit)).list({} as never);
    expect(await getClinic.handler({}, {} as never)).toEqual(visit);
  });
});
