#!/usr/bin/env node
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadBackendConfig } from './config.mjs';
import { createProviders } from './providers.mjs';

const results = [];
const report = async (name, task) => {
  try { const detail = await task(); results.push({ name, status: 'passed', ...(detail ?? {}) }); }
  catch (error) { results.push({ name, status: 'failed', error: sanitize(error) }); }
};
const sanitize = (error) => error instanceof Error ? error.message.replace(/https?:\/\/\S+/g, '[provider endpoint]').replace(/[A-Za-z0-9_-]{28,}/g, '[redacted]').slice(0, 240) : 'Unknown provider error';
const httpError = async (response, provider) => { if (!response.ok) throw new Error(`${provider} request failed (${response.status}).`); };
const now = () => new Date().toISOString();

const config = await loadBackendConfig();
const providers = await createProviders(config);
const jobId = `smoke-${randomUUID()}`;
const objectPrefix = `synthetic-smoke/${jobId}`;
const syntheticSpeech = 'Hello, this is a synthetic Ari sales coaching test. I asked about the customer’s current needs, listened carefully, and agreed to follow up tomorrow at ten.';
let inputAudio;
let uploadedAudio;
let debriefAudio;
let selectedModel = config.gemini.model;
const state = { id: jobId, synthetic: true, state: 'created', createdAt: now(), transcript: null, analysis: null, audio: {} };
const saveState = async () => { const dir = join(tmpdir(), 'ari-provider-smoke'); await mkdir(dir, { recursive: true }); await writeFile(join(dir, `${jobId}.json`), JSON.stringify(state, null, 2), { mode: 0o600 }); };

await report('elevenlabs_auth_and_sia_voice', async () => {
  const response = await fetch('https://api.elevenlabs.io/v1/voices', { headers: { 'xi-api-key': config.elevenLabs.apiKey } });
  await httpError(response, 'ElevenLabs');
  const body = await response.json();
  const voices = Array.isArray(body.voices) ? body.voices : [];
  const siaId = process.env.ARI_VOICE_SIA ?? 'CUvmi6RSy4BQr6vnMyEw';
  const sia = voices.find((voice) => voice.voice_id === siaId);
  if (!sia) throw new Error(`Configured Sia voice is unavailable (HTTP 200; ${voices.length} voices listed).`);
  state.voice = { id: siaId, name: sia.name, category: sia.category ?? null };
  return { voiceAvailable: true, voiceName: sia.name, voiceCategory: sia.category ?? 'unspecified', accountVoiceCount: voices.length };
});

await report('elevenlabs_synthetic_speech', async () => {
  const voiceId = process.env.ARI_VOICE_SIA ?? 'CUvmi6RSy4BQr6vnMyEw';
  const audio = await providers.synthesize('Ari synthetic coaching test. You listened well and confirmed a clear follow-up.', voiceId);
  if (audio.byteLength < 100) throw new Error('ElevenLabs returned an unexpectedly small audio sample.');
  inputAudio = audio;
  return { bytes: audio.byteLength, sha256: createHash('sha256').update(audio).digest('hex') };
});

await report('r2_bucket_and_object_roundtrip', async () => {
  await providers.storage.verifyBucket();
  const key = `${objectPrefix}/synthetic.mp3`;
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
  const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models', { headers: { 'x-goog-api-key': config.gemini.apiKey } });
  await httpError(response, 'Gemini model discovery');
  const body = await response.json();
  const models = (body.models ?? []).filter((model) => model.supportedGenerationMethods?.includes('generateContent')).map((model) => model.name);
  const preferred = ['models/gemini-3.8-flash', 'models/gemini-3.1-flash', `models/${config.gemini.model}`, 'models/gemini-2.5-flash'];
  selectedModel = preferred.find((candidate) => models.includes(candidate))?.replace(/^models\//, '') ?? models[0]?.replace(/^models\//, '');
  if (!selectedModel) throw new Error('Gemini returned no generateContent model.');
  return { generateContentModels: models.length, selectedModel };
});

await report('gemini_synthetic_structured_coaching', async () => {
  const { GeminiAdapter } = await import('./intelligence/gemini.mjs');
  const adapter = new GeminiAdapter(config.gemini.apiKey, selectedModel);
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
    const gemini = new GeminiAdapter(config.gemini.apiKey, selectedModel);
    const transcript = await gemini.transcribe(inputAudio, 'audio/mpeg');
    if (!transcript.text.trim()) throw new Error('Gemini transcription was empty.');
    const analysis = await gemini.analyze(transcript);
    state.transcript = transcript; state.analysis = analysis; state.state = 'analyzed'; await saveState();
    return { transcriptCharacters: transcript.text.length, coachingItems: analysis.coaching.length, strengths: analysis.strengths.length, improvements: analysis.improvements.length };
  });
}

if (state.analysis) await report('r2_pipeline_audio_and_debrief_persistence', async () => {
  const originalKey = `${objectPrefix}/recording.mp3`;
  const original = await providers.storage.put(originalKey, inputAudio, { jobId, synthetic: 'true', type: 'recording' });
  const debriefText = state.analysis.coaching.join(' ') || state.analysis.summary;
  debriefAudio = await providers.synthesize(debriefText, process.env.ARI_VOICE_SIA ?? 'CUvmi6RSy4BQr6vnMyEw');
  const debriefKey = `${objectPrefix}/debrief.mp3`;
  const debrief = await providers.storage.put(debriefKey, debriefAudio, { jobId, synthetic: 'true', type: 'debrief' });
  await providers.storage.verify(originalKey, original.checksum); await providers.storage.verify(debriefKey, debrief.checksum);
  state.audio = { recording: { key: originalKey, checksum: original.checksum, bytes: original.bytes }, debrief: { key: debriefKey, checksum: debrief.checksum, bytes: debrief.bytes } };
  state.state = 'completed'; state.completedAt = now(); await saveState();
  return { recordingChecksumVerified: true, debriefChecksumVerified: true, debriefBytes: debrief.bytes, jobStateFile: join(tmpdir(), 'ari-provider-smoke', `${jobId}.json`) };
});

if (!state.analysis && uploadedAudio) { state.audio.testObject = uploadedAudio; state.state = 'partial'; await saveState(); }
console.log(JSON.stringify({ jobId, syntheticOnly: true, results }, null, 2));
if (results.some((result) => result.status === 'failed')) process.exitCode = 1;
