import { readFileSync } from 'node:fs';
import path from 'node:path';
import { DEMO_ICD10_CODES } from '../domain/demo/demoCodes';

describe('demo diagnosis codes', () => {
  it('are the sample file, line for line', () => {
    const file = readFileSync(
      path.join(__dirname, '../persistence/sample-data/icd10cm-sample.txt'),
      'utf8'
    );
    expect(DEMO_ICD10_CODES.trim()).toBe(file.trim());
    expect(DEMO_ICD10_CODES.trim().split('\n')).toHaveLength(14);
  });
});
