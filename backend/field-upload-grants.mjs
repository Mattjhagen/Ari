import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const audience = 'ari-field-upload-v1';
const consentVersion = 'field-recording-consent-v1';
const uploadConsentVersion = 'field-cloud-upload-consent-v1';
const b64 = value => Buffer.from(value).toString('base64url');
const validId = value => typeof value === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const validAccount = value => typeof value === 'string' && /^[A-Za-z0-9._:@-]{1,128}$/.test(value);
const mac = (payload, secret) => createHmac('sha256', createHmac('sha256', secret).update('ari-field-upload-grant-key-v1').digest()).update(payload).digest('base64url');

export function issueFieldUploadGrant(input, { secret, now = Date.now(), ttlMs = 15 * 60_000, retentionDays = 30 }) {
  if (!secret || secret.length < 32 || !validAccount(input.accountId) || !validId(input.recordingId) || !validId(input.fieldSessionId)
    || !/^[a-f0-9]{64}$/.test(input.checksum ?? '') || !Number.isSafeInteger(input.bytes) || input.bytes < 1
    || !['audio/mp4', 'audio/m4a', 'audio/aac', 'audio/wav'].includes(input.mimeType)
    || !Number.isSafeInteger(input.durationMs) || input.durationMs < 1
    || input.consentVersion !== consentVersion || input.uploadConsentVersion !== uploadConsentVersion
    || !Number.isFinite(Date.parse(input.consentAcknowledgedAt ?? '')) || !Number.isFinite(Date.parse(input.uploadConsentAcknowledgedAt ?? ''))
    || !Number.isFinite(Date.parse(input.createdAt ?? '')) || !Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 365) {
    throw new Error('Field upload grant request is invalid.');
  }
  const issuedAt = Math.floor(now / 1000);
  const claims = {
    aud: audience, scope: 'recordings:field-upload', sub: input.accountId, recordingId: input.recordingId, fieldSessionId: input.fieldSessionId,
    checksum: input.checksum, bytes: input.bytes, mimeType: input.mimeType, durationMs: input.durationMs,
    createdAt: new Date(input.createdAt).toISOString(), consentVersion, consentAcknowledgedAt: new Date(input.consentAcknowledgedAt).toISOString(), uploadConsentVersion,
    uploadConsentAcknowledgedAt: new Date(input.uploadConsentAcknowledgedAt).toISOString(),
    retentionDays, iat: issuedAt, exp: Math.floor((now + ttlMs) / 1000), jti: randomBytes(16).toString('hex'),
  };
  const payload = b64(JSON.stringify(claims));
  return { grant: `${payload}.${mac(payload, secret)}`, expiresAt: new Date(claims.exp * 1000).toISOString(), retentionDays, processing: 'not-authorized' };
}

export function verifyFieldUploadGrant(token, expected, secret, now = Date.now()) {
  try {
    const [payload, supplied, extra] = String(token ?? '').split('.');
    if (!payload || !supplied || extra) return null;
    const computed = Buffer.from(mac(payload, secret)); const actual = Buffer.from(supplied);
    if (computed.length !== actual.length || !timingSafeEqual(computed, actual)) return null;
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    const seconds = Math.floor(now / 1000);
    if (claims.aud !== audience || claims.scope !== 'recordings:field-upload' || !validAccount(claims.sub)
      || claims.sub !== expected.accountId || claims.recordingId !== expected.recordingId || claims.fieldSessionId !== expected.fieldSessionId
      || claims.checksum !== expected.checksum || claims.bytes !== expected.bytes || claims.mimeType !== expected.mimeType
      || claims.durationMs !== expected.durationMs || claims.consentVersion !== consentVersion
      || claims.consentAcknowledgedAt !== expected.consentAcknowledgedAt || claims.uploadConsentAcknowledgedAt !== expected.uploadConsentAcknowledgedAt
      || claims.uploadConsentVersion !== uploadConsentVersion || claims.createdAt !== expected.createdAt
      || !Number.isInteger(claims.iat) || claims.iat > seconds + 30 || !Number.isInteger(claims.exp) || claims.exp <= seconds
      || !Number.isInteger(claims.retentionDays) || claims.retentionDays < 1 || claims.retentionDays > 365) return null;
    return claims;
  } catch { return null; }
}

export const FIELD_RECORDING_CONSENT_VERSION = consentVersion;
export const FIELD_UPLOAD_CONSENT_VERSION = uploadConsentVersion;
