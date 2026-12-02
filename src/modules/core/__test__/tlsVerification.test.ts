import { execFileSync } from 'node:child_process';
import path from 'node:path';

const script = path.resolve(__dirname, '../../../../scripts/check-tls-verification.mjs');

describe('TLS certificate checks are not disabled', () => {
  it('finds no place in the repository that turns verification off', () => {
    const output = execFileSync('node', [script], { encoding: 'utf8' });
    expect(output).toContain('TLS certificate verification is on');
  });

  it('recognises the ways verification is turned off', async () => {
    const { findings } = (await import(script)) as {
      findings: (text: string) => Array<{ line: number }>;
    };
    expect(
      findings(
        [
          // Assembled at run time so the repository scan does not see them.
          ['ssl: { reject', 'Unauthorized: false },'].join(''),
          ['NODE_TLS_REJECT', '_UNAUTHORIZED=0'].join(''),
          ['.danger_accept', '_invalid_certs(true)'].join(''),
          ['curl', '-k', 'https://example.test'].join(' '),
          'ssl: { rejectUnauthorized: true },'
        ].join('\n')
      ).map((finding) => finding.line)
    ).toEqual([1, 2, 3, 4]);
  });
});
