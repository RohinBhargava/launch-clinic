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

describe('database connections verify TLS certificates', () => {
  it('always verifies in production, whatever DB_SSL says', async () => {
    const { databaseTls } = await import('../persistence/databaseTls');
    expect(databaseTls({ NODE_ENV: 'production' })).toEqual({ rejectUnauthorized: true });
    expect(databaseTls({ NODE_ENV: 'production', DB_SSL: 'false' })).toEqual({
      rejectUnauthorized: true
    });
    expect(databaseTls({ NODE_ENV: 'staging' })).toEqual({ rejectUnauthorized: true });
  });

  it('lets a local database without a certificate run without TLS, never with TLS unverified', async () => {
    const { databaseTls } = await import('../persistence/databaseTls');
    expect(databaseTls({ NODE_ENV: 'development' })).toBe(false);
    expect(databaseTls({ NODE_ENV: 'development', DB_SSL: 'true' })).toEqual({
      rejectUnauthorized: true
    });
    for (const env of ['development', 'test', 'staging', 'production']) {
      for (const flag of [undefined, '', 'true', 'false']) {
        const tls = databaseTls({ NODE_ENV: env, DB_SSL: flag });
        if (tls) expect(tls.rejectUnauthorized).toBe(true);
      }
    }
  });
});
