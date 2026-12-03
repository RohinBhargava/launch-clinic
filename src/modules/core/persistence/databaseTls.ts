/**
 * TLS for every service's database connection.
 *
 * Production always connects over TLS with full certificate verification
 * (`rejectUnauthorized: true`; RDS trust comes from the CA bundle baked into
 * the image via NODE_EXTRA_CA_CERTS). DB_SSL only chooses TLS on or off
 * outside production (a local Postgres in Docker has no certificate);
 * nothing anywhere turns certificate verification off.
 */
export type DatabaseTls = false | { rejectUnauthorized: true };

export function databaseTls(env: {
  NODE_ENV?: string;
  DB_SSL?: string;
}): DatabaseTls {
  const verified = { rejectUnauthorized: true } as const;
  if (env.NODE_ENV === 'production') return verified;
  if (env.DB_SSL != null && env.DB_SSL !== '') {
    return env.DB_SSL === 'true' ? verified : false;
  }
  return env.NODE_ENV === 'development' || env.NODE_ENV === 'test'
    ? false
    : verified;
}
