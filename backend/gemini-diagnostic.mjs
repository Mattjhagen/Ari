#!/usr/bin/env node
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { loadBackendConfig } from './config.mjs';
import {
  classifyGeminiFailure,
  GEMINI_DIAGNOSTIC_LIMITS,
  geminiDiagnosticCostEnvelope,
  validateDiagnosticCoaching,
  validateDiagnosticTranscript,
} from './intelligence/gemini-diagnostic-guard.mjs';

const execFileAsync = promisify(execFile);
const AUTH_FLAG = '--authorize-gemini-synthetic-only';
const MAX_APPROVED_USD = 0.10;
const MODEL_RATES = Object.freeze({ model: 'gemini-3.8-flash', inputUsdPerMillionWorstCase: 0.75, outputUsdPerMillion: 3.75, validThrough: '2026-12-31', source: 'Google Gemini API standard pricing verified 2026-11-29' });
const TEXT_PROMPT = 'For this synthetic sales role-play transcript only, return JSON with title, summary, outcome, trainingRelevance, evidence, and coaching. Provide exactly one concise coaching item and one evidence item if supported. Evidence must quote the transcript verbatim and use a timestamp from an overlapping supplied segment. Do not invent events, outcomes, or commitments. Set outcome to follow_up_requested only if the transcript supports it. Set trainingRelevance to improvement_opportunity only when a specific transcript-grounded opportunity exists. Evidence fields: quote, startMs, endMs, insight, kind (positive|improvement), category, confidence. Coaching fields: action, rationale, evidenceQuote. Transcript: ';
const SCRIPT = [
  { speaker: 'Representative', voice: 'kal', text: 'What matters most about your internet?' },
  { speaker: 'Customer', voice: 'slt', text: 'My bill went up, and video calls keep freezing.' },
  { speaker: 'Representative', voice: 'kal', text: 'What have you tried so far?' },
  { speaker: 'Customer', voice: 'slt', text: 'Nothing. I worry switching will cost too much.' },
  { speaker: 'Representative', voice: 'kal', text: 'I can check installation cost. May I call tomorrow?' },
  { speaker: 'Customer', voice: 'slt', text: 'Yes, after two.' },
];
const fail = (message) => { throw new Error(message); };
const safeError = (error, key) => String(error?.message ?? 'Provider request failed.')
  .replaceAll(key, '[redacted]')
  .replace(/https?:\/\/\S+/g, '[provider endpoint]')
  .replace(/[A-Za-z0-9_-]{28,}/g, '[redacted]')
  .replace(/[\r\n\t]+/g, ' ').slice(0, 180);
const gatesOff = config => config.cloudProviderCallsEnabled === false
  && config.authorizedCloudProviders.size === 0
  && config.providerSmokeAuthorized === false
  && config.syntheticProcessingEnabled === false
  && config.syntheticAccountIds.size === 0
  && config.liveProcessingEnabled === false
  && config.liveAccountIds.size === 0;

function assertCli() {
  const args = process.argv.slice(2);
  if (!args.includes(AUTH_FLAG) || !args.includes('--max-cost-usd=0.10')) {
    fail(`Refusing network access. Run only with ${AUTH_FLAG} --max-cost-usd=0.10 after operator authorization.`);
  }
  if (!args.includes(`--model=${MODEL_RATES.model}`)) fail(`This diagnostic is restricted to ${MODEL_RATES.model}.`);
  if (args.some(arg => arg.startsWith('--only=') && arg !== '--only=transcription')) fail('The optional diagnostic stage must be transcription.');
  if (args.some(arg => arg.startsWith('--provider=') && arg !== '--provider=gemini')) fail('This diagnostic only supports Gemini.');
}

async function requestJson(url, init, stage, apiKey) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(new DOMException('Request deadline exceeded.', 'TimeoutError')), GEMINI_DIAGNOSTIC_LIMITS.timeoutMs);
  const started = performance.now();
  try {
    const response = await fetch(url, { ...init, signal: controller.signal, redirect: 'error' });
    const text = await response.text();
    if (text.length > 2_000_000) fail(`${stage}: provider response exceeded the 2 MB diagnostic limit.`);
    let body;
    try { body = JSON.parse(text); } catch { body = null; }
    if (!response.ok) {
      const detail = body?.error?.message ?? '';
      const error = new Error(safeError(detail || `HTTP ${response.status} ${body?.error?.status ?? ''} ${body?.error?.code ?? ''}`, apiKey));
      error.status = response.status;
      error.providerCode = typeof body?.error?.status === 'string' ? body.error.status.slice(0, 80) : null;
      error.providerClass = classifyGeminiFailure({ status: response.status, message: detail || body?.error?.status });
      throw error;
    }
    return { body, status: response.status, latencyMs: Math.round(performance.now() - started) };
  } catch (error) {
    if (!error.providerClass) error.providerClass = classifyGeminiFailure({ name: error?.name, message: error?.message });
    error.safeMessage = safeError(error, apiKey);
    error.stage = stage;
    throw error;
  } finally { clearTimeout(timeout); }
}

async function makeAudio(tempDir) {
  const wavs = [];
  const utteranceWindows = [];
  let cursorMs = 0;
  for (let index = 0; index < SCRIPT.length; index += 1) {
    const textPath = join(tempDir, `utterance-${index}.txt`);
    const wavPath = join(tempDir, `utterance-${index}.wav`);
    await writeFile(textPath, SCRIPT[index].text, { mode: 0o600 });
    const padding = index < SCRIPT.length - 1 ? ['-af', 'apad=pad_dur=0.12'] : [];
    await execFileAsync('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', `flite=textfile=${textPath}:voice=${SCRIPT[index].voice}`, ...padding, '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', wavPath], { timeout: 10_000, maxBuffer: 16_384 });
    const duration = await execFileAsync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', wavPath], { timeout: 5_000, maxBuffer: 2_048 });
    const durationMs = Math.round(Number(duration.stdout.trim()) * 1000);
    if (!Number.isFinite(durationMs) || durationMs <= 0) fail('Synthetic audio duration could not be measured.');
    utteranceWindows.push({ speaker: SCRIPT[index].speaker, text: SCRIPT[index].text, startMs: cursorMs, endMs: cursorMs + durationMs });
    cursorMs += durationMs;
    wavs.push(wavPath);
  }
  const graph = wavs.map((_, index) => `[${index}:a]`).join('') + `concat=n=${wavs.length}:v=0:a=1[out]`;
  const audioPath = join(tempDir, 'synthetic-roleplay.wav');
  await execFileAsync('ffmpeg', ['-nostdin', '-hide_banner', '-loglevel', 'error', ...wavs.flatMap(path => ['-i', path]), '-filter_complex', graph, '-map', '[out]', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', audioPath], { timeout: 10_000, maxBuffer: 16_384 });
  const bytes = await readFile(audioPath);
  const measured = await execFileAsync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', audioPath], { timeout: 5_000, maxBuffer: 2_048 });
  const durationMs = Math.round(Number(measured.stdout.trim()) * 1000);
  if (bytes.length > GEMINI_DIAGNOSTIC_LIMITS.maxAudioBytes || durationMs > GEMINI_DIAGNOSTIC_LIMITS.maxAudioSeconds * 1000) fail('Synthetic audio exceeded its byte or duration cap; no provider generation was made.');
  return { bytes, durationMs, utteranceWindows, audioPath };
}

async function countTokens(base, apiKey, contents, stage) {
  const result = await requestJson(`${base}:countTokens`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({ contents }),
  }, stage, apiKey);
  const count = result.body?.totalTokens;
  if (!Number.isSafeInteger(count) || count < 0 || count > GEMINI_DIAGNOSTIC_LIMITS.maxCountedInputTokens) fail(`${stage}: input exceeds the ${GEMINI_DIAGNOSTIC_LIMITS.maxCountedInputTokens}-token ceiling.`);
  return { totalTokens: count, latencyMs: result.latencyMs };
}

async function generateOnce(base, apiKey, contents, stage, generationCounter) {
  if (generationCounter.count >= GEMINI_DIAGNOSTIC_LIMITS.maxGenerationRequests) fail('Diagnostic generation request count exceeded its hard maximum.');
  generationCounter.count += 1;
  const result = await requestJson(`${base}:generateContent`, {
    method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({ contents, generationConfig: { responseMimeType: 'application/json', maxOutputTokens: GEMINI_DIAGNOSTIC_LIMITS.maxOutputTokens, temperature: 0 } }),
  }, stage, apiKey);
  const parts = result.body?.candidates?.[0]?.content?.parts ?? [];
  const text = parts.map(part => typeof part.text === 'string' ? part.text : '').join('');
  if (!text) fail(`${stage}: Gemini returned no text candidate.`);
  return { text, latencyMs: result.latencyMs, model: result.body?.modelVersion ?? null, usage: result.body?.usageMetadata ?? null, finishReason: result.body?.candidates?.[0]?.finishReason ?? null };
}

function estimatedRequestCostUsd(usage) {
  const inputTokens = Number.isSafeInteger(usage?.promptTokenCount) ? usage.promptTokenCount : GEMINI_DIAGNOSTIC_LIMITS.maxCountedInputTokens + GEMINI_DIAGNOSTIC_LIMITS.uncountedInputMarginTokens;
  const outputReported = (Number.isSafeInteger(usage?.candidatesTokenCount) ? usage.candidatesTokenCount : 0) + (Number.isSafeInteger(usage?.thoughtsTokenCount) ? usage.thoughtsTokenCount : 0);
  const outputTokens = usage && (Number.isSafeInteger(usage.candidatesTokenCount) || Number.isSafeInteger(usage.thoughtsTokenCount)) ? outputReported : GEMINI_DIAGNOSTIC_LIMITS.maxOutputTokens;
  return { inputTokens, outputTokens, estimatedUpperUsd: Math.round(((inputTokens * MODEL_RATES.inputUsdPerMillionWorstCase + outputTokens * MODEL_RATES.outputUsdPerMillion) / 1_000_000) * 1e9) / 1e9, basis: usage ? 'provider usage metadata at standard-tier per-token input/output rates' : 'per-request token ceiling' };
}

async function main() {
  fail('Gemini generation is suspended. Use the explicitly authorized, budget-enforced provider pipeline for future synthetic acceptance.');
  assertCli();
  const config = await loadBackendConfig();
  if (!gatesOff(config)) fail('Refusing diagnostic because one or more global, live, synthetic, or provider authorization gates are already enabled.');
  if (!config.gemini.apiKey) fail('Gemini credential configuration is missing.');
  if (config.gemini.fallbackModels.length !== 0) fail('Automatic Gemini model fallback must be disabled for this diagnostic.');
  if (new Date().toISOString().slice(0, 10) > MODEL_RATES.validThrough) fail('The verified Gemini pricing snapshot has expired; refresh model pricing before generation.');
  const tempDir = await mkdtemp(join(tmpdir(), 'ari-gemini-oneoff-'));
  const generationCounter = { count: 0 };
  const report = { provider: 'gemini', model: MODEL_RATES.model, syntheticOnly: true, noFallback: true, limits: GEMINI_DIAGNOSTIC_LIMITS, pricing: MODEL_RATES, generationRequests: [], tokenCounts: [], modelDiscovery: null, costEnvelope: null };
  try {
    const base = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL_RATES.model)}`;
    const modelDetails = await requestJson(base, { headers: { 'x-goog-api-key': config.gemini.apiKey } }, 'account model details', config.gemini.apiKey);
    const details = modelDetails.body;
    if (details?.name !== `models/${MODEL_RATES.model}` || !details?.supportedGenerationMethods?.includes('generateContent') || !details?.supportedGenerationMethods?.includes('countTokens')) fail('The account model details do not confirm the required Gemini methods.');
    report.modelDetails = { httpStatus: modelDetails.status, latencyMs: modelDetails.latencyMs, name: details.name, supportedGenerationMethods: details.supportedGenerationMethods, inputTokenLimit: details.inputTokenLimit ?? null, outputTokenLimit: details.outputTokenLimit ?? null };
    const discovery = await requestJson('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000', { headers: { 'x-goog-api-key': config.gemini.apiKey } }, 'model discovery', config.gemini.apiKey);
    const model = (discovery.body?.models ?? []).find(item => item.name === `models/${MODEL_RATES.model}`);
    if (!model?.supportedGenerationMethods?.includes('generateContent')) fail('Configured Gemini model is not listed as generateContent-capable.');
    report.modelDiscovery = { httpStatus: discovery.status, latencyMs: discovery.latencyMs, listed: true, generateContent: true, inputTokenLimit: model.inputTokenLimit ?? null, outputTokenLimit: model.outputTokenLimit ?? null };

    const audio = await makeAudio(tempDir);
    report.syntheticAudio = { generator: 'local Flite TTS used only to create synthetic input', mimeType: 'audio/wav', bytes: audio.bytes.length, durationMs: audio.durationMs, sha256: (await import('node:crypto')).createHash('sha256').update(audio.bytes).digest('hex'), utteranceCount: audio.utteranceWindows.length };
    const prompt = 'Transcribe only audible words. Return JSON with text and segments [{startMs,endMs,speaker,text}]. Times must be audio-relative milliseconds and remain within the clip. Use Unknown when speaker role is unclear. Do not infer missing words. The audio is a synthetic fiber-sales role-play.';
    const audioPart = { inlineData: { mimeType: 'audio/wav', data: audio.bytes.toString('base64') } };
    const transcriptionContents = [{ role: 'user', parts: [audioPart, { text: prompt }] }];
    const transcriptCount = await countTokens(base, config.gemini.apiKey, transcriptionContents, 'transcription token count');
    report.tokenCounts.push({ stage: 'transcription', ...transcriptCount });

    const referenceTranscript = {
      text: SCRIPT.map(item => item.text).join(' '),
      segments: SCRIPT.map((item, index) => ({ ...item, ...audio.utteranceWindows[index] })),
    };
    const analysisPrompt = `${TEXT_PROMPT}${JSON.stringify(referenceTranscript)}`;
    const analysisContents = [{ role: 'user', parts: [{ text: analysisPrompt }] }];
    const analysisCount = await countTokens(base, config.gemini.apiKey, analysisContents, 'reasoning token count');
    report.tokenCounts.push({ stage: 'reasoning', ...analysisCount });

    // Price both authorized calls before any generation; all prompt tokens are
    // conservatively charged at the model's higher audio-input rate.
    const envelope = geminiDiagnosticCostEnvelope([analysisCount.totalTokens, transcriptCount.totalTokens]);
    if (envelope.reservedEnvelopeUsd > MAX_APPROVED_USD) fail('Reserved request envelope exceeds the operator-approved $0.10 cap.');
    report.costEnvelope = { assumption: 'standard paid-tier list pricing, worst-case audio input rate, 10x reserve', ...envelope, approvedMaximumUsd: MAX_APPROVED_USD, generationRequestMaximum: GEMINI_DIAGNOSTIC_LIMITS.maxGenerationRequests };

    const transcriptionOnly = process.argv.includes('--only=transcription');
    let coaching = null;
    if (!transcriptionOnly) {
      try {
        const coachingResponse = await generateOnce(base, config.gemini.apiKey, analysisContents, 'structured reasoning and coaching', generationCounter);
        coaching = JSON.parse(coachingResponse.text);
        validateDiagnosticCoaching(coaching, referenceTranscript, audio.durationMs);
        report.generationRequests.push({ stage: 'reasoning_and_coaching', latencyMs: coachingResponse.latencyMs, model: coachingResponse.model, finishReason: coachingResponse.finishReason, usage: coachingResponse.usage, costEstimate: estimatedRequestCostUsd(coachingResponse.usage) });
        report.coaching = coaching;
      } catch (error) {
        report.stageFailures ??= [];
        report.stageFailures.push({ stage: error.stage ?? 'structured reasoning and coaching', classification: error.providerClass ?? classifyGeminiFailure({ name: error.name, status: error.status, message: error.message }), httpStatus: error.status ?? null, detail: error.safeMessage ?? safeError(error, config.gemini.apiKey) });
      }
    }

    let transcription;
    try {
      transcription = await generateOnce(base, config.gemini.apiKey, transcriptionContents, 'synthetic audio transcription', generationCounter);
    } catch (error) {
      report.stageFailures ??= [];
      report.stageFailures.push({ stage: error.stage ?? 'synthetic audio transcription', classification: error.providerClass ?? classifyGeminiFailure({ name: error.name, status: error.status, message: error.message }), httpStatus: error.status ?? null, detail: error.safeMessage ?? safeError(error, config.gemini.apiKey) });
      if (!coaching) throw error;
    }
    if (transcription) {
    let transcript;
    try { transcript = JSON.parse(transcription.text); } catch { fail('Gemini transcription response was not valid JSON.'); }
    validateDiagnosticTranscript(transcript, audio.durationMs);
    report.generationRequests.push({ stage: 'transcription', latencyMs: transcription.latencyMs, model: transcription.model, finishReason: transcription.finishReason, usage: transcription.usage, costEstimate: estimatedRequestCostUsd(transcription.usage) });
    report.transcript = transcript;
    report.transcriptWordErrorRate = wordErrorRate(referenceTranscript.text, transcript.text);
    report.timestampWindowChecks = transcript.segments.map(segment => ({ startMs: segment.startMs, endMs: segment.endMs, excerpt: segment.text.slice(0, 100), overlapsSyntheticSpeech: audio.utteranceWindows.some(window => segment.startMs <= window.endMs + 1_000 && segment.endMs >= window.startMs - 1_000) }));
    report.coachingEvidenceCrossCheck = coaching?.evidence?.map(item => {
      const matching = transcript.segments.filter(segment => segment.text.toLocaleLowerCase().includes(item.quote.toLocaleLowerCase()));
      return { exactQuoteFoundInProviderTranscript: matching.length > 0, timestampOverlapsProviderTranscript: matching.some(segment => item.startMs <= segment.endMs + 500 && item.endMs >= segment.startMs - 500) };
    }) ?? null;
    report.evidenceGroundingVerified = Boolean(report.coachingEvidenceCrossCheck?.length) && report.coachingEvidenceCrossCheck.every(item => item.exactQuoteFoundInProviderTranscript && item.timestampOverlapsProviderTranscript);
    report.status = !coaching && transcriptionOnly ? 'transcription_completed_reasoning_not_run' : report.evidenceGroundingVerified ? 'completed' : 'partial_evidence_not_cross-validated_with_provider_transcript';
    }
  } catch (error) {
    report.status = 'failed';
    report.failure = { stage: error.stage ?? 'preflight_or_validation', classification: error.providerClass ?? classifyGeminiFailure({ name: error.name, status: error.status, message: error.message }), httpStatus: error.status ?? null, providerCode: error.providerCode ?? null, detail: error.safeMessage ?? safeError(error, '') };
  } finally {
    const postConfig = await loadBackendConfig();
    report.authorizationGatesRestored = gatesOff(postConfig);
    report.generationAttempts = generationCounter.count;
    const knownCost = report.generationRequests.reduce((sum, item) => sum + item.costEstimate.estimatedUpperUsd, 0);
    const unreportedAttempts = Math.max(0, generationCounter.count - report.generationRequests.length);
    const maximumPerCallUsd = estimatedRequestCostUsd(null).estimatedUpperUsd;
    report.estimatedSpendUpperBoundUsd = Math.round((knownCost + unreportedAttempts * maximumPerCallUsd) * 1e9) / 1e9;
    report.maximumReservedRunSpendUsd = GEMINI_DIAGNOSTIC_LIMITS.runEnvelopeUsd;
    report.approvedMaximumSpendUsd = MAX_APPROVED_USD;
    report.remainingBudgetAtReservedEnvelopeUsd = Math.max(0, Math.round((MAX_APPROVED_USD - GEMINI_DIAGNOSTIC_LIMITS.runEnvelopeUsd) * 100_000) / 100_000);
    report.externalProvidersTouched = ['gemini'];
    await writeFile(join(tmpdir(), 'ari-gemini-diagnostic-latest.json'), JSON.stringify(report, null, 2), { mode: 0o600 });
    await rm(tempDir, { recursive: true, force: true });
  }
  console.log(JSON.stringify(report, null, 2));
  if (report.status !== 'completed') process.exitCode = 1;
}

function wordErrorRate(reference, hypothesis) {
  const a = reference.toLowerCase().match(/[a-z0-9']+/g) ?? [];
  const b = hypothesis.toLowerCase().match(/[a-z0-9']+/g) ?? [];
  const row = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    let diagonal = row[0]; row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const previous = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, diagonal + (a[i - 1] === b[j - 1] ? 0 : 1));
      diagonal = previous;
    }
  }
  return a.length ? Math.round((row[b.length] / a.length) * 1000) / 1000 : 0;
}

if (process.argv[1] && new URL(import.meta.url).pathname === process.argv[1]) await main();
