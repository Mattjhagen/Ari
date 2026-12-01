import { createPublicKey, verify as verifySignature } from 'node:crypto';

const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const METADATA_URL = 'https://login.microsoftonline.com/organizations/v2.0/.well-known/openid-configuration';
const fail = code => Object.assign(new Error('Microsoft authentication failed.'), { code });
const decodePart = value => JSON.parse(Buffer.from(value, 'base64url').toString('utf8'));

/** Validates an Entra v2 delegated access token intended for Ari API.
 * It never treats email/UPN as identity and never grants Ari product entitlements. */
export function createMicrosoftTokenVerifier({ apiAudience, mobileClientIds, allowedTenantIds, fetchImpl = fetch, now = () => Math.floor(Date.now() / 1000), cacheMs = 60 * 60_000 }) {
  const clients = new Set(mobileClientIds ?? []);
  const tenants = new Set((allowedTenantIds ?? []).map(value => value.toLowerCase()));
  if (typeof apiAudience !== 'string' || !apiAudience || clients.size === 0 || [...clients].some(value => !GUID.test(value)) || tenants.size === 0 || [...tenants].some(value => !GUID.test(value))) throw new Error('Entra validation requires an API audience and explicit client and tenant allowlists.');
  let metadataCache = null;
  let keysCache = null;

  const fetchJson = async url => {
    let response;
    try { response = await fetchImpl(url, { redirect: 'error', signal: AbortSignal.timeout(5_000), headers: { accept: 'application/json' } }); }
    catch { throw fail('identity_metadata_unavailable'); }
    if (!response.ok) throw fail('identity_metadata_unavailable');
    try { return await response.json(); } catch { throw fail('identity_metadata_invalid'); }
  };

  async function signingKey(kid, forceRefresh = false) {
    if (!metadataCache || metadataCache.expiresAt <= Date.now() || forceRefresh) {
      const metadata = await fetchJson(METADATA_URL);
      let jwksUrl;
      try { jwksUrl = new URL(metadata.jwks_uri); } catch { throw fail('identity_metadata_invalid'); }
      if (jwksUrl.protocol !== 'https:' || jwksUrl.hostname !== 'login.microsoftonline.com') throw fail('identity_metadata_invalid');
      metadataCache = { jwksUri: jwksUrl.href, issuer: metadata.issuer, expiresAt: Date.now() + cacheMs };
      keysCache = null;
    }
    if (!keysCache || keysCache.expiresAt <= Date.now() || forceRefresh) {
      const document = await fetchJson(metadataCache.jwksUri);
      if (!Array.isArray(document.keys)) throw fail('identity_keys_invalid');
      keysCache = { keys: document.keys, expiresAt: Date.now() + cacheMs };
    }
    const key = keysCache.keys.find(item => item.kid === kid && item.kty === 'RSA' && item.use === 'sig' && (!item.alg || item.alg === 'RS256'));
    if (!key) return null;
    return { key, issuer: metadataCache.issuer };
  }

  return async function verifyMicrosoftAccessToken(token) {
    if (typeof token !== 'string' || token.length > 20_000) throw fail('invalid_token');
    const parts = token.split('.');
    if (parts.length !== 3) throw fail('invalid_token');
    let header; let claims;
    try { header = decodePart(parts[0]); claims = decodePart(parts[1]); } catch { throw fail('invalid_token'); }
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid || header.crit || header.jku || header.x5u) throw fail('invalid_token');
    if (claims.ver !== '2.0' || claims.aud !== apiAudience || typeof claims.tid !== 'string' || !GUID.test(claims.tid) || typeof claims.oid !== 'string' || !GUID.test(claims.oid)) throw fail('invalid_claims');
    const tenantId = claims.tid.toLowerCase();
    if (!tenants.has(tenantId)) throw fail('tenant_not_allowed');
    const expectedIssuer = `https://login.microsoftonline.com/${tenantId}/v2.0`;
    if (claims.iss !== expectedIssuer) throw fail('invalid_issuer');
    const clientId = claims.azp ?? claims.appid;
    if (typeof clientId !== 'string' || !clients.has(clientId)) throw fail('client_not_allowed');
    const scopes = typeof claims.scp === 'string' ? claims.scp.split(/\s+/).filter(Boolean) : [];
    if (!scopes.includes('access_as_user')) throw fail('scope_required');
    const timestamp = now();
    if (!Number.isInteger(claims.exp) || claims.exp <= timestamp || !Number.isInteger(claims.nbf) || claims.nbf > timestamp + 60) throw fail('token_expired_or_not_yet_valid');

    let selected = await signingKey(header.kid);
    if (!selected) selected = await signingKey(header.kid, true);
    if (!selected) throw fail('signing_key_unknown');
    const templateIssuer = typeof selected.issuer === 'string' ? selected.issuer : '';
    if (templateIssuer.replace('{tenantid}', tenantId) !== expectedIssuer) throw fail('signing_key_issuer_invalid');
    let publicKey;
    try { publicKey = createPublicKey({ key: selected.key, format: 'jwk' }); } catch { throw fail('signing_key_invalid'); }
    let signatureValid = false;
    try { signatureValid = verifySignature('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), publicKey, Buffer.from(parts[2], 'base64url')); } catch { /* invalid signature */ }
    if (!signatureValid) throw fail('invalid_signature');
    return Object.freeze({
      authProvider: 'microsoft-entra',
      tenantId,
      objectId: claims.oid.toLowerCase(),
      accountId: `${tenantId}:${claims.oid.toLowerCase()}`,
      clientId,
      scopes: Object.freeze(scopes),
      scope: Object.freeze([]), // Ari entitlements are a separate server-side decision.
    });
  };
}
