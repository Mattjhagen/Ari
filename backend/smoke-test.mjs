#!/usr/bin/env node
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadBackendConfig } from './config.mjs';
import { createProviders } from './providers.mjs';
import { discoverGeminiModels } from './intelligence/gemini.mjs';
import { assertProviderSmokeAuthorized } from './intelligence/smoke-authorization.mjs';

throw new Error('Legacy provider smoke harness is disabled because it contains direct provider and storage requests outside the durable budget gateway. Use mocked tests until a budget-aware synthetic acceptance runner is approved.');

const rawFetch = globalThis.fetch.bind(globalThis);
globalThis.fetch = (input, init = {}) => rawFetch(input, { ...init, signal: init.signal ?? AbortSignal.timeout(45_000) });

const results = [];
const report = async (name, task) => {
  try { const detail = await task(); results.push({ name, status: 'passed', ...(detail ?? {}) }); }
  catch (error) { results.push({ name, status: 'failed', error: sanitize(error), ...(error?.model ? { attemptedModel: String(error.model).slice(0, 100) } : {}) }); }
};
const sanitize = (error) => error instanceof Error ? error.message.replace(/https?:\/\/\S+/g, '[provider endpoint]').replace(/[A-Za-z0-9_-]{28,}/g, '[redacted]').slice(0, 240) : 'Unknown provider error';
const httpError = async (response, provider) => { if (!response.ok) throw new Error(`${provider} request failed (${response.status}).`); };
const now = () => new Date().toISOString();

const config = await loadBackendConfig();
assertProviderSmokeAuthorized(config);
const providers = await createProviders(config);
const jobId = `smoke-${randomUUID()}`;
const objectPrefix = `synthetic-smoke/${jobId}`;
const smokeVoiceId = process.env.ARI_SMOKE_VOICE_ID ?? config.developmentVoiceId;
const temporaryObjectKeys = [];
const syntheticSpeech = 'Hello, this is a synthetic Ari sales coaching test. I asked about the customer’s current needs, listened carefully, and agreed to follow up tomorrow at ten.';
let inputAudio;
let uploadedAudio;
let debriefAudio;
let selectedModel = config.gemini.model;
let callableCandidates = [];
const state = { id: jobId, synthetic: true, state: 'created', createdAt: now(), transcript: null, analysis: null, audio: {} };
const saveState = async () => { const dir = join(tmpdir(), 'ari-provider-smoke'); await mkdir(dir, { recursive: true }); await writeFile(join(dir, `${jobId}.json`), JSON.stringify(state, null, 2), { mode: 0o600 }); };

await report('elevenlabs_auth_and_development_voice', async () => {
  const response = await fetch('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': config.elevenLabs.apiKey } });
  await httpError(response, 'ElevenLabs');
  const body = await response.json();
  const voices = Array.isArray(body.voices) ? body.voices : [];
  const voice = voices.find((candidate) => candidate.voice_id === smokeVoiceId);
  if (!voice) throw new Error(`Configured development voice is unavailable (HTTP 200; ${voices.length} voices listed).`);
  state.voice = { id: smokeVoiceId, name: voice.name, category: voice.category ?? null };
  return { voiceAvailable: true, voiceName: voice.name, voiceCategory: voice.category ?? 'unspecified', accountVoiceCount: voices.length };
});

await report('elevenlabs_synthetic_speech', async () => {
  const audio = await providers.synthesize('Ari synthetic coaching test. You listened well and confirmed a clear follow-up.', smokeVoiceId);
  if (audio.byteLength < 100) throw new Error('ElevenLabs returned an unexpectedly small audio sample.');
  inputAudio = audio;
  return { bytes: audio.byteLength, sha256: createHash('sha256').update(audio).digest('hex') };
});

await report('r2_bucket_and_object_roundtrip', async () => {
  await providers.storage.verifyBucket();
  const key = `${objectPrefix}/synthetic.mp3`;
  temporaryObjectKeys.push(key);
  const saved = await providers.storage.put(key, inputAudio ?? Buffer.from('synthetic smoke fixture; not customer data'), { jobId, synthetic: 'true' });
  const checked = await providers.storage.verify(key, saved.checksum);
  const signedUrl = await providers.storage.signedReadUrl(key, 90);
  const signedResponse = await fetch(signedUrl);
  await httpError(signedResponse, 'R2 signed read');
  const signedBytes = new Uint8Array(await signedResponse.arrayBuffer());
  const signedHash = createHash('sha256').update(signedBytes).digest('hex');
  if (signedHash !== saved.checksum) throw new Error('Signed URL content checksum mismatch.');
  uploadedAudio = { key, checksum: saved.checksum, bytes: saved.bytes };
  await providers.storage.remove(key);
  return { bytes: checked.body.byteLength, checksumVerified: true, signedUrlVerified: true, temporaryObjectDeleted: true };
});

await report('gemini_auth_model_discovery', async () => {
  const models = await discoverGeminiModels(config.gemini.apiKey);
  if (!models.length) throw new Error('Gemini returned no generateContent model.');
  const usableForTextAndAudio = name => !/(?:-tts|-image|-live|-transcribe|native-audio|embedding)/i.test(name);
  const standardFlash = models.filter(name => /^gemini-\d+(?:\.\d+)?-flash$/i.test(name) && usableForTextAndAudio(name));
  const flashLite = models.filter(name => /^gemini-\d+(?:\.\d+)?-flash-lite$/i.test(name) && usableForTextAndAudio(name));
  standardFlash.sort((left, right) => right.localeCompare(left, undefined, { numeric: true }));
  flashLite.sort((left, right) => right.localeCompare(left, undefined, { numeric: true }));
  const latestAliases = ['gemini-flash-latest', 'gemini-flash-lite-latest'].filter(name => models.includes(name));
  const remainingModels = models.filter(name => usableForTextAndAudio(name) && !/(?:-preview|experimental)/i.test(name));
  callableCandidates = [...new Set([...standardFlash, ...flashLite, ...latestAliases, ...(models.includes(config.gemini.model) && usableForTextAndAudio(config.gemini.model) ? [config.gemini.model] : []), ...remainingModels])];
  if (!callableCandidates.length) throw new Error('Gemini returned no suitable non-TTS generation model.');
  selectedModel = callableCandidates[0];
  return { generateContentModels: models.length, candidateCount: callableCandidates.length, selectedModel };
});

await report('gemini_synthetic_structured_coaching', async () => {
  const { GeminiAdapter } = await import('./intelligence/gemini.mjs');
  const adapter = new GeminiAdapter(config.gemini.apiKey, selectedModel, fetch, callableCandidates.filter(model => model !== selectedModel).slice(0, 4));
  const transcript = { text: 'Representative: What matters most to you? Customer: Reliable service. Representative: I can follow up tomorrow at ten. Customer: Yes, that works.' };
  const analysis = await adapter.analyze(transcript);
  state.transcript = transcript; state.analysis = analysis; state.state = 'analyzed'; await saveState();
  return { selectedModel, structuredJsonValidated: true, coachingItems: analysis.coaching.length, evidenceItems: analysis.evidence.length };
});

await report('livekit_connectivity_and_scoped_token', async () => {
  const host = config.livekit.url.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/$/, '');
  const response = await fetch(`${host}/`, { method: 'GET' });
  if (response.status >= 500) throw new Error(`LiveKit server health failed (${response.status}).`);
  const token = await providers.liveKitToken({ identity: `smoke-${jobId}`, organizationId: 'synthetic-org', districtId: 'synthetic-district', teamId: 'synthetic-team', publish: false });
  const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString());
  if (payload.video?.canPublish !== false || payload.video?.room !== 'org:synthetic-org:district:synthetic-district:team:synthetic-team') throw new Error('LiveKit token scope or default publish denial was invalid.');
  return { serverResponse: response.status, scopedRoomVerified: true, publishDeniedByDefault: true };
});

if (inputAudio) {
  state.state = 'audio_ready'; state.audio.source = { bytes: inputAudio.byteLength, sha256: createHash('sha256').update(inputAudio).digest('hex') }; await saveState();
  await report('synthetic_pipeline_gemini_transcription_and_analysis', async () => {
    const { GeminiAdapter } = await import('./intelligence/gemini.mjs');
    const gemini = new GeminiAdapter(config.gemini.apiKey, selectedModel, fetch, callableCandidates.filter(model => model !== selectedModel).slice(0, 4));
    const transcript = await gemini.transcribe(inputAudio, 'audio/mpeg');
    if (!transcript.text.trim()) throw new Error('Gemini transcription was empty.');
    const analysis = await gemini.analyze(transcript);
    state.transcript = transcript; state.analysis = analysis; state.state = 'analyzed'; await saveState();
    return { transcriptCharacters: transcript.text.length, transcriptSegments: transcript.segments.length, coachingItems: analysis.coaching.length, strengths: analysis.strengths.length, improvementOpportunities: analysis.weaknesses.length };
  });
}

if (state.analysis) await report('r2_pipeline_audio_and_debrief_persistence', async () => {
  const originalKey = `${objectPrefix}/recording.mp3`;
  temporaryObjectKeys.push(originalKey);
  const original = await providers.storage.put(originalKey, inputAudio, { jobId, synthetic: 'true', type: 'recording' });
  const debriefText = state.analysis.coaching.map(item => item.action).join(' ') || state.analysis.summary;
  debriefAudio = await providers.synthesize(debriefText, smokeVoiceId);
  const debriefKey = `${objectPrefix}/debrief.mp3`;
  temporaryObjectKeys.push(debriefKey);
  const debrief = await providers.storage.put(debriefKey, debriefAudio, { jobId, synthetic: 'true', type: 'debrief' });
  await providers.storage.verify(originalKey, original.checksum); await providers.storage.verify(debriefKey, debrief.checksum);
  state.audio = { recording: { checksum: original.checksum, bytes: original.bytes }, debrief: { checksum: debrief.checksum, bytes: debrief.bytes }, verifiedThenDeleted: true };
  state.state = 'completed'; state.completedAt = now(); await saveState();
  return { recordingChecksumVerified: true, debriefChecksumVerified: true, debriefBytes: debrief.bytes, jobStateFile: join(tmpdir(), 'ari-provider-smoke', `${jobId}.json`) };
});

await report('r2_synthetic_object_cleanup', async () => {
  for (const key of temporaryObjectKeys) await providers.storage.remove(key);
  return { temporaryObjectsDeleted: temporaryObjectKeys.length };
});

if (!state.analysis && uploadedAudio) { state.audio.testObject = { checksum: uploadedAudio.checksum, bytes: uploadedAudio.bytes, verifiedThenDeleted: true }; state.state = 'partial'; await saveState(); }
console.log(JSON.stringify({ jobId, syntheticOnly: true, results }, null, 2));
if (results.some((result) => result.status === 'failed')) process.exitCode = 1;
