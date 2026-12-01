import test from 'node:test';
import assert from 'node:assert/strict';
import { providerCapabilityReport, assertCloudProviderAuthorized } from '../intelligence/capabilities.mjs';
import { createAriApi } from '../server.mjs';
import { issueMobileToken } from '../auth.mjs';
import { createProviders } from '../providers.mjs';
import { assertProviderSmokeAuthorized } from '../intelligence/smoke-authorization.mjs';

const secret = 'test-only-provider-capability-secret-0123456789';
const configured = {
  cloudProviderCallsEnabled: false,
  authorizedCloudProviders: new Set(),
  analysisProvider: 'gemini', transcriptionProvider: 'gemini', chatProvider: 'disabled', ttsProvider: 'elevenlabs',
  gemini: { apiKey: 'fixture-secret', model: 'configured-model' },
  openai: { apiKey: '', analysisModel: '', chatModel: '' },
  groq: { apiKey: '', model: '' }, together: {}, fireworks: {}, deepgram: {},
  elevenLabs: { apiKey: 'fixture-secret', modelId: 'fixture-tts-model' },
};

test('minimal liveness endpoint is public and reveals no configuration', async () => {
  const api = createAriApi({ config: { ...configured, apiTokenSecret: secret, apiRequestsPerMinute: 20 }, providers: { storage: {} } });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  try {
    const response = await fetch(`http://127.0.0.1:${api.address().port}/healthz`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: 'ok' });
  } finally { await new Promise(resolve => api.close(resolve)); }
});

test('capability report distinguishes configured credentials from authorization and live health', () => {
  const report = providerCapabilityReport(configured);
  const gemini = report.providers.find(provider => provider.id === 'gemini');
  const openai = report.providers.find(provider => provider.id === 'openai');
  const groq = report.providers.find(provider => provider.id === 'groq');
  assert.equal(report.cloudRequestsEnabled, false);
  assert.equal(gemini.status, 'configured-not-authorized');
  assert.equal(gemini.health, 'not-checked');
  assert.equal(gemini.capabilities.transcription, true);
  assert.equal(openai.status, 'configuration-incomplete');
  assert.equal(groq.adapterImplemented, true);
  assert.equal(groq.status, 'configuration-incomplete');
  assert.equal(JSON.stringify(report).includes('fixture-secret'), false);
  assert.equal(JSON.stringify(report).includes('configured-model'), false);
});

test('cloud provider gate requires both global enablement and per-provider authorization', () => {
  assert.throws(() => assertCloudProviderAuthorized(configured, 'gemini'), error => error.code === 'provider_not_authorized');
  const allowlistedOnly = { ...configured, authorizedCloudProviders: new Set(['gemini']) };
  assert.throws(() => assertCloudProviderAuthorized(allowlistedOnly, 'gemini'), error => error.code === 'provider_not_authorized');
  const enabledOnly = { ...configured, cloudProviderCallsEnabled: true };
  assert.throws(() => assertCloudProviderAuthorized(enabledOnly, 'gemini'), error => error.code === 'provider_not_authorized');
  const authorized = { ...configured, cloudProviderCallsEnabled: true, authorizedCloudProviders: new Set(['gemini']) };
  assert.doesNotThrow(() => assertCloudProviderAuthorized(authorized, 'gemini'));
  assert.throws(() => assertCloudProviderAuthorized(authorized, 'groq'), error => error.code === 'provider_not_authorized');
});

test('provider smoke stays offline until its explicit gate and exact allowlist are present', () => {
  assert.throws(() => assertProviderSmokeAuthorized(configured), /made no network requests/);
  const partial = { ...configured, providerSmokeAuthorized: true, cloudProviderCallsEnabled: true, authorizedCloudProviders: new Set(['gemini']) };
  assert.throws(() => assertProviderSmokeAuthorized(partial), /made no network requests/);
  const ready = { ...partial, authorizedCloudProviders: new Set(['gemini', 'elevenlabs']) };
  assert.doesNotThrow(() => assertProviderSmokeAuthorized(ready));
});

test('provider factory blocks Gemini reasoning and ElevenLabs speech before network access by default', async () => {
  let outbound = 0;
  const previousFetch = globalThis.fetch;
  globalThis.fetch = async () => { outbound += 1; throw new Error('network must not be reached'); };
  try {
    const providers = await createProviders({
      ...configured,
      r2: { bucket: 'test', endpoint: 'https://storage.invalid', accessKeyId: 'fixture', secretAccessKey: 'fixture', region: 'auto' },
      storageLimitBytes: 1024,
      gemini: { apiKey: 'fixture', model: 'fixture-model', fallbackModels: [] },
      elevenLabs: { apiKey: 'fixture', modelId: 'fixture-tts-model', defaultVoiceId: 'SAz9YHcvj6GT2YYXdXww' },
      availableVoiceIds: ['SAz9YHcvj6GT2YYXdXww'],
    });
    assert.throws(() => providers.analyzer.analyze({ text: 'Synthetic.', segments: [] }, 1000), error => error.code === 'provider_not_authorized');
    assert.throws(() => providers.synthesize('Synthetic test speech.', 'SAz9YHcvj6GT2YYXdXww'), error => error.code === 'provider_not_authorized');
    assert.equal(outbound, 0);
  } finally { globalThis.fetch = previousFetch; }
});

test('provider capability endpoint requires authenticated intelligence read scope and reveals no secrets', async () => {
  const api = createAriApi({ config: { ...configured, apiTokenSecret: secret, apiRequestsPerMinute: 20 }, providers: { storage: {} } });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${api.address().port}`;
  try {
    assert.equal((await fetch(`${base}/v1/intelligence/capabilities`)).status, 401);
    const token = issueMobileToken('account-a', secret);
    const response = await fetch(`${base}/v1/intelligence/capabilities`, { headers: { authorization: `Bearer ${token}` } });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.providers.find(provider => provider.id === 'gemini').requestAuthorized, false);
    assert.equal(JSON.stringify(body).includes('fixture-secret'), false);
  } finally { await new Promise(resolve => api.close(resolve)); }
});
