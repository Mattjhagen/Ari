import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { issueFieldUploadGrant, verifyFieldUploadGrant } from '../field-upload-grants.mjs';

const secret = 'field-grant-test-secret-with-at-least-32-bytes';
const fixture = (overrides = {}) => ({ accountId: 'rep-a@tenant.test', recordingId: 'rec_field_1', fieldSessionId: 'field_session_a', checksum: 'a'.repeat(64), bytes: 1234, mimeType: 'audio/mp4', durationMs: 2_000, createdAt: '2026-12-01T10:00:00.000Z', consentVersion: 'field-recording-consent-v1', consentAcknowledgedAt: '2026-12-01T10:00:01.000Z', uploadConsentVersion: 'field-cloud-upload-consent-v1', uploadConsentAcknowledgedAt: '2026-12-01T10:01:00.000Z', ...overrides });

test('field upload grant is short-lived, owner-bound, recording-bound and separate from processing', () => {
  const now = Date.parse('2026-12-01T10:02:00.000Z');
  const details = fixture(); const issued = issueFieldUploadGrant(details, { secret, now, retentionDays: 14 });
  const expected = { ...details, createdAt: new Date(details.createdAt).toISOString(), consentAcknowledgedAt: new Date(details.consentAcknowledgedAt).toISOString(), uploadConsentAcknowledgedAt: new Date(details.uploadConsentAcknowledgedAt).toISOString() };
  const claims = verifyFieldUploadGrant(issued.grant, expected, secret, now);
  assert.equal(claims.sub, details.accountId);
  assert.equal(claims.scope, 'recordings:field-upload');
  assert.equal(claims.retentionDays, 14);
  assert.equal(issued.processing, 'not-authorized');
  assert.equal(verifyFieldUploadGrant(issued.grant, { ...expected, accountId: 'other@tenant.test' }, secret, now), null);
  assert.equal(verifyFieldUploadGrant(issued.grant, { ...expected, checksum: 'b'.repeat(64) }, secret, now), null);
  assert.equal(verifyFieldUploadGrant(issued.grant, expected, secret, now + 16 * 60_000), null);
});

test('field upload requires owner allowlists, two separate consent records and a scoped upload grant; no AI job is scheduled', async () => {
  const jobDirectory = await mkdtemp(join(tmpdir(), 'ari-field-auth-test-'));
  process.env.ARI_JOB_DIRECTORY = jobDirectory;
  const { createAriApi } = await import('../server.mjs');
  const { issueMobileToken } = await import('../auth.mjs');
  const { listJobs } = await import('../processing/jobs.mjs');
  const bytes = Buffer.from('synthetic field capture bytes');
  const checksum = createHash('sha256').update(bytes).digest('hex');
  const scheduled = []; const stored = [];
  const providers = { storage: { async assertCapacity() {}, async put(key, data) { stored.push({ key, data: Buffer.from(data) }); return { checksum, bytes: data.length }; }, async verify(key, expected) { return { key, checksum: expected, body: bytes }; }, async remove() {} } };
  const config = { apiTokenSecret: secret, availableVoiceIds: [], developmentVoiceId: 'voice', syntheticProcessingEnabled: false, syntheticAccountIds: new Set(), fieldCaptureEnabled: true, fieldCaptureAccountIds: new Set(['rep-a@tenant.test']), fieldUploadEnabled: true, fieldUploadAccountIds: new Set(['rep-a@tenant.test']), fieldProcessingEnabled: false, fieldProcessingAccountIds: new Set(), liveProcessingEnabled: false, liveAccountIds: new Set(), cloudProviderCallsEnabled: false, authorizedCloudProviders: new Set(), transcriptionProvider: 'groq', analysisProvider: 'groq', fieldRetentionDays: 14, maxRecordingDurationMs: 600_000, maxUploadBytes: 1_000_000 };
  const token = (account, scopes) => issueMobileToken(account, secret, 3600, Math.floor(Date.now() / 1000), scopes);
  const api = createAriApi({ config, providers, schedule: id => scheduled.push(id) });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${api.address().port}`;
  try {
    const ownerToken = token('rep-a@tenant.test', ['recordings:field-capture', 'recordings:field-upload', 'recordings:field-process']);
    const outsiderToken = token('rep-b@tenant.test', ['recordings:field-capture', 'recordings:field-upload']);
    const auth = value => ({ authorization: `Bearer ${value}` });
    const session = await (await fetch(`${base}/v1/session`, { headers: auth(ownerToken) })).json();
    assert.deepEqual(session.recordingAuthorization, { fieldCapture: true, fieldUpload: true, fieldProcessing: false, retentionDays: 14 });
    const outsider = await (await fetch(`${base}/v1/session`, { headers: auth(outsiderToken) })).json();
    assert.equal(outsider.recordingAuthorization.fieldCapture, false);
    const createdAt = new Date(Date.now() - 3_000).toISOString();
    const consentAcknowledgedAt = new Date(Date.now() - 2_000).toISOString();
    const uploadConsentAcknowledgedAt = new Date().toISOString();
    const details = { recordingId: 'rec_field_owner', fieldSessionId: 'field_session_owner', checksum, bytes: bytes.length, mimeType: 'audio/mp4', durationMs: 2_000, createdAt, consentVersion: 'field-recording-consent-v1', consentAcknowledgedAt, uploadConsentVersion: 'field-cloud-upload-consent-v1', uploadConsentAcknowledgedAt };
    const metadata = { durationMs: details.durationMs, createdAt, fieldSessionId: details.fieldSessionId, consentVersion: details.consentVersion, consentAcknowledgedAt, uploadConsentVersion: details.uploadConsentVersion, uploadConsentAcknowledgedAt };
    const noGrant = await fetch(`${base}/v1/recordings`, { method: 'POST', headers: { ...auth(ownerToken), 'content-type': 'audio/mp4', 'x-recording-id': details.recordingId, 'x-content-sha256': checksum, 'x-ari-audio-scope': 'field-consented', 'x-recording-metadata': encodeURIComponent(JSON.stringify(metadata)) }, body: bytes });
    assert.equal(noGrant.status, 403);
    assert.equal(stored.length, 0);
    const grantResponse = await fetch(`${base}/v1/recordings/upload-grants`, { method: 'POST', headers: { ...auth(ownerToken), 'content-type': 'application/json' }, body: JSON.stringify(details) });
    const grant = await grantResponse.json();
    assert.equal(grantResponse.status, 201, JSON.stringify(grant));
    assert.equal(grant.processing, 'not-authorized');
    const uploadResponse = await fetch(`${base}/v1/recordings`, { method: 'POST', headers: { ...auth(ownerToken), 'content-type': 'audio/mp4', 'x-recording-id': details.recordingId, 'x-content-sha256': checksum, 'x-ari-audio-scope': 'field-consented', 'x-ari-upload-grant': grant.grant, 'x-recording-metadata': encodeURIComponent(JSON.stringify(metadata)) }, body: bytes });
    assert.equal(uploadResponse.status, 202);
    const uploaded = await uploadResponse.json();
    assert.equal(uploaded.state, 'stored_unprocessed');
    assert.equal(uploaded.audioScope, 'field-consented');
    assert.equal(uploaded.processingAuthorization, 'not-authorized');
    assert.equal(scheduled.length, 0);
    const jobs = await listJobs('rep-a@tenant.test');
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].uploadConsentAcknowledgedAt, uploadConsentAcknowledgedAt);
    const processResponse = await fetch(`${base}/v1/recordings/${details.recordingId}/process`, { method: 'POST', headers: { ...auth(ownerToken), 'content-type': 'application/json' }, body: JSON.stringify({ consentVersion: 'field-ai-processing-consent-v1', consentAcknowledgedAt: new Date().toISOString() }) });
    assert.equal(processResponse.status, 403);
    const outsiderGrant = await fetch(`${base}/v1/recordings/upload-grants`, { method: 'POST', headers: { ...auth(outsiderToken), 'content-type': 'application/json' }, body: JSON.stringify({ ...details, recordingId: 'rec_field_other' }) });
    assert.equal(outsiderGrant.status, 403);
    const crossAccount = await fetch(`${base}/v1/recordings/${details.recordingId}`, { headers: auth(outsiderToken) });
    assert.equal(crossAccount.status, 404);
  } finally { await new Promise(resolve => api.close(resolve)); }
});
