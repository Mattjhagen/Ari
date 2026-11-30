import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const encode = value => Buffer.from(value).toString('base64url');
const signature = (value, secret) => createHmac('sha256', secret).update(value).digest('base64url');
const BASE_SCOPES = ['recordings:write', 'recordings:read', 'voices:read', 'intel:read', 'intel:write', 'private:read', 'private:write', 'intelligence:read', 'connect:read'];

export function issueMobileToken(accountId, secret, ttlSeconds = 60 * 60 * 8, now = Math.floor(Date.now() / 1000), extraScopes = []) {
  if (typeof accountId !== 'string' || !/^[A-Za-z0-9._:@-]{1,128}$/.test(accountId) || !secret || ttlSeconds < 60 || ttlSeconds > 60 * 60 * 24) throw new Error('Invalid mobile token parameters.');
  if (!Array.isArray(extraScopes) || extraScopes.some(scope => !['recordings:synthetic', 'connect:transmit'].includes(scope))) throw new Error('Invalid mobile token scope.');
  const header = encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = encode(JSON.stringify({ sub: accountId, aud: 'ari-mobile', scope: [...BASE_SCOPES, ...extraScopes], iat: now, exp: now + ttlSeconds, jti: randomBytes(12).toString('hex') }));
  const unsigned = `${header}.${payload}`;
  return `${unsigned}.${signature(unsigned, secret)}`;
}

export function verifyMobileToken(token, secret, now = Math.floor(Date.now() / 1000)) {
  try {
    const [headerPart, payloadPart, signaturePart] = token.split('.');
    if (!headerPart || !payloadPart || !signaturePart) return null;
    const unsigned = `${headerPart}.${payloadPart}`;
    const expected = Buffer.from(signature(unsigned, secret)); const actual = Buffer.from(signaturePart);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
    const header = JSON.parse(Buffer.from(headerPart, 'base64url').toString());
    const payload = JSON.parse(Buffer.from(payloadPart, 'base64url').toString());
    if (header.alg !== 'HS256' || payload.aud !== 'ari-mobile' || typeof payload.sub !== 'string' || !payload.sub || !Number.isInteger(payload.iat) || payload.iat > now + 30 || !Number.isInteger(payload.exp) || payload.exp <= now || payload.exp <= payload.iat || !Array.isArray(payload.scope) || !payload.scope.every(scope => ['recordings:write', 'recordings:read', 'voices:read', 'recordings:synthetic', 'intel:read', 'intel:write', 'private:read', 'private:write', 'intelligence:read', 'connect:read', 'connect:transmit'].includes(scope)) || typeof payload.jti !== 'string' || !/^[a-f0-9]{24}$/.test(payload.jti)) return null;
    return { accountId: payload.sub, scope: payload.scope, tokenId: payload.jti };
  } catch { return null; }
}
