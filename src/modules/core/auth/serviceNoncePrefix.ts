/** Scope shared Redis keys to the current service's managed ACL partition. */
export function serviceRedisPrefix(namespace: string): string {
  const partition =
    process.env.REDIS_KEY_PREFIX || process.env.FORKLAUNCH_REDIS_KEY_PREFIX;
  return (partition ? partition.replace(/:+$/, '') + ':' : '') + namespace;
}

export function serviceNoncePrefix(service: string): string {
  return serviceRedisPrefix(`hmac-nonce:${service}:`);
}
