import { codesWrittenIn } from '../domain/utils/codingClient.util';

describe('codes written out in a note', () => {
  it('finds diagnosis and procedure codes by their shape', () => {
    expect(
      codesWrittenIn(
        'Acute URI (J06.9), also I10. Office visit PROC-001; labs PROC-003 x2. Wellness G0438.'
      )
    ).toEqual({
      diagnosisCodes: ['J06.9', 'I10'],
      procedures: [
        { code: 'PROC-001', units: 1 },
        { code: 'PROC-003', units: 2 },
        { code: 'G0438', units: 1 }
      ]
    });
  });

  it('does not guess a code from the wording', () => {
    expect(
      codesWrittenIn(
        'Annual physical exam. Blood pressure 128/82. Ordered a lab panel.'
      )
    ).toEqual({ diagnosisCodes: [], procedures: [] });
  });

  it('lists each code once', () => {
    expect(codesWrittenIn('J06.9 again J06.9. PROC-001 and PROC-001.')).toEqual({
      diagnosisCodes: ['J06.9'],
      procedures: [{ code: 'PROC-001', units: 1 }]
    });
  });
});
