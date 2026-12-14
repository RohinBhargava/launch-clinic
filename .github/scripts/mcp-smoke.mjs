import assert from 'node:assert/strict';
import {generateKeyPairSync, randomUUID, sign} from 'node:crypto';

// This identity exists only for one smoke run. The temporary IAM service
// receives just the public key. No real IAM or user account is involved.
export function pricingFixture(issuer, audience) {
  assert.ok(issuer && audience, 'Pricing requires a test issuer and audience');
  const {privateKey, publicKey} = generateKeyPairSync('rsa', {modulusLength: 2048});
  const kid = randomUUID();
  const jwks = {keys: [{...publicKey.export({format: 'jwk'}), kid, alg: 'RS256', use: 'sig'}]};
  const json = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const session = () => {
    const now = Math.floor(Date.now() / 1000);
    const claims = {sub: randomUUID(), iss: issuer, aud: audience, iat: now, exp: now + 120};
    const body = json({alg: 'RS256', typ: 'JWT', kid}) + '.' + json(claims);
    return body + '.' + sign('sha256', Buffer.from(body), privateKey).toString('base64url');
  };
  return {jwks, session};
}

export async function verifyTools(base, fixture) {
  const params = {protocolVersion: '2025-11-25', capabilities: {},
    clientInfo: {name: 'forklaunch-ci', version: '1.0.0'}};
  const headers = {'content-type': 'application/json', accept: 'application/json, text/event-stream'};
  const request = (method, params) => fetch(`${base}/mcp`, {
    method: 'POST', headers, signal: AbortSignal.timeout(10_000), redirect: 'error',
    body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params})
  });
  if (fixture) {
    const unsigned = await request('initialize', params);
    await unsigned.body?.cancel();
    assert.equal(unsigned.status, 401, 'Pricing must require a session');
    headers.authorization = 'Bearer ' + fixture.session();
  }
  async function rpc(method, params = {}) {
    const response = await request(method, params);
    assert.equal(response.status, 200, 'MCP ' + method);
    const session = response.headers.get('mcp-session-id');
    if (session) headers['mcp-session-id'] = session;
    const text = await response.text();
    const event = text.split('\n').filter(line => line.startsWith('data:')).at(-1);
    const body = JSON.parse(event ? event.slice(5) : text);
    assert.ok(!body.error, 'MCP error during ' + method);
    return body.result;
  }
  const initialized = await rpc('initialize', params);
  assert.ok(initialized.capabilities?.tools, 'MCP must advertise tools');
  const {tools} = await rpc('tools/list');
  assert.ok(tools.length > 0, 'MCP must list tools');
}
