/** Keep replay-protection records inside this deployment's Redis ACL. */
export function serviceNoncePrefix(service: string): string {
  const partition = process.env.REDIS_KEY_PREFIX || process.env.FORKLAUNCH_REDIS_KEY_PREFIX || '';
  return (partition ? partition.replace(/:+$/, '') + ':' : '') + 'hmac-nonce:' + service + ':';
}
