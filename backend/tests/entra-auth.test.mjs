import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { createMicrosoftTokenVerifier } from '../entra-auth.mjs';
import { createAriApi } from '../server.mjs';

const tenantId = '36c3b8fb-6b18-470c-b695-1e1c6a4f21ec';
const clientId = '5a387907-c5bf-44f4-b599-c7df6a44ff50';
const apiId = '9955117e-1b33-46c1-b92f-8f8cd3b8f579';
const objectId = '11111111-2222-4333-8444-555555555555';
const b64 = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'test-kid', kty: 'RSA', use: 'sig', alg: 'RS256', issuer: 'https://login.microsoftonline.com/{tenantid}/v2.0' };
const baseClaims = now => ({ ver: '2.0', aud: apiId, iss: `https://login.microsoftonline.com/${tenantId}/v2.0`, tid: tenantId, oid: objectId, azp: clientId, scp: 'access_as_user User.Read', nbf: now - 2, exp: now + 600 });
function tokenFor(claims, signingKey = privateKey, kid = 'test-kid') {
  const unsigned = `${b64({ alg: 'RS256', typ: 'JWT', kid })}.${b64(claims)}`;
  return `${unsigned}.${sign('RSA-SHA256', Buffer.from(unsigned), signingKey).toString('base64url')}`;
}
function setup(now = 1_800_000_000, keys = [jwk]) {
  const fetches = [];
  const fetchImpl = async url => {
    fetches.push(String(url));
    if (String(url) === 'https://login.microsoftonline.com/organizations/v2.0/.well-known/openid-configuration') return Response.json({ issuer: 'https://login.microsoftonline.com/{tenantid}/v2.0', jwks_uri: 'https://login.microsoftonline.com/common/discovery/v2.0/keys' });
    if (String(url) === 'https://login.microsoftonline.com/common/discovery/v2.0/keys') return Response.json({ keys });
    throw new Error('Unexpected URL');
  };
  return { verify: createMicrosoftTokenVerifier({ apiAudience: apiId, mobileClientIds: [clientId], allowedTenantIds: [tenantId], fetchImpl, now: () => now }), fetches };
}

test('valid Entra API access token resolves identity from tenant and object ID only', async () => {
  const { verify, fetches } = setup();
  const identity = await verify(tokenFor(baseClaims(1_800_000_000)));
  assert.equal(identity.accountId, `${tenantId}:${objectId}`);
  assert.equal(identity.authProvider, 'microsoft-entra');
  assert.deepEqual(identity.scope, []);
  assert.equal(fetches.length, 2);
});

test('Entra validation rejects wrong audience, tenant, client, issuer, scope, version, expiry and ID-token-shaped payloads', async () => {
  const cases = [
    [claims => ({ ...claims, aud: clientId }), 'invalid_claims'],
    [claims => ({ ...claims, tid: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee', iss: 'https://login.microsoftonline.com/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee/v2.0' }), 'tenant_not_allowed'],
    [claims => ({ ...claims, azp: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee' }), 'client_not_allowed'],
    [claims => ({ ...claims, iss: 'https://login.microsoftonline.com/organizations/v2.0' }), 'invalid_issuer'],
    [claims => ({ ...claims, scp: undefined }), 'scope_required'],
    [claims => ({ ...claims, ver: '1.0' }), 'invalid_claims'],
    [claims => ({ ...claims, exp: 1_799_999_999 }), 'token_expired_or_not_yet_valid'],
    [claims => ({ ...claims, scp: undefined, nonce: 'id-token-claim' }), 'scope_required'],
  ];
  for (const [mutate, code] of cases) {
    const { verify } = setup();
    await assert.rejects(() => verify(tokenFor(mutate(baseClaims(1_800_000_000)))), error => error.code === code);
  }
});

test('Entra validation rejects bad signatures, unknown keys, header key URLs and invalid configuration', async () => {
  const { privateKey: otherKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const wrongSignature = setup();
  await assert.rejects(() => wrongSignature.verify(tokenFor(baseClaims(1_800_000_000), otherKey)), error => error.code === 'invalid_signature');
  const unknownKey = setup();
  await assert.rejects(() => unknownKey.verify(tokenFor(baseClaims(1_800_000_000), privateKey, 'unknown')), error => error.code === 'signing_key_unknown');
  const { verify } = setup();
  const unsigned = `${b64({ alg: 'RS256', kid: 'test-kid', jku: 'https://attacker.example/keys' })}.${b64(baseClaims(1_800_000_000))}`;
  await assert.rejects(() => verify(`${unsigned}.${sign('RSA-SHA256', Buffer.from(unsigned), privateKey).toString('base64url')}`), error => error.code === 'invalid_token');
  assert.throws(() => createMicrosoftTokenVerifier({ apiAudience: apiId, mobileClientIds: [clientId], allowedTenantIds: [] }), /explicit client and tenant allowlists/);
});

test('Entra login identifies an account but grants no product access without a server entitlement', async () => {
  const api = createAriApi({
    config: { entra: { enabled: true }, apiRequestsPerMinute: 30, apiUploadsPerHour: 5 },
    providers: {},
    microsoftTokenVerifier: async token => token === 'valid-test-token' ? { authProvider: 'microsoft-entra', accountId: `${tenantId}:${objectId}`, tenantId, objectId } : null,
  });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${api.address().port}`;
  try {
    const headers = { authorization: 'Bearer valid-test-token' };
    const session = await fetch(`${base}/v1/session`, { headers });
    assert.equal(session.status, 200);
    assert.deepEqual(await session.json(), { accountId: `${tenantId}:${objectId}`, authProvider: 'microsoft-entra', tenantId, objectId, access: 'not_provisioned' });
    const feed = await fetch(`${base}/v1/intel/feed`, { headers });
    assert.equal(feed.status, 403);
    assert.equal((await feed.json()).code, 'organization_entitlement_required');
  } finally { await new Promise(resolve => api.close(resolve)); }
});
