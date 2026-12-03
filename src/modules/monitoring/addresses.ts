import { createHmac } from 'node:crypto';

/**
 * A client IP address in a form that can be logged: a keyed hash (the same
 * address always gives the same value, so repeated attempts from one source
 * can be grouped) and its network (/24 for IPv4, /48 for IPv6). The address
 * itself never reaches the logs.
 */
export function pseudonymousAddress(
  address: string,
  key: string = process.env.HMAC_SECRET_KEY ?? ''
): { 'client.address_hash': string; 'client.network': string } {
  const normalized = address.trim().toLowerCase().replace(/^::ffff:/, '');
  const hash = createHmac('sha256', key)
    .update(normalized)
    .digest('hex')
    .slice(0, 16);
  let network = 'unknown';
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(normalized)) {
    network = `${normalized.split('.').slice(0, 3).join('.')}.0/24`;
  } else if (normalized.includes(':')) {
    const groups = normalized.split(':').filter(Boolean).slice(0, 3);
    network = `${groups.join(':')}::/48`;
  }
  return { 'client.address_hash': hash, 'client.network': network };
}
