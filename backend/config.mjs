import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const ENV_PATH = process.env.ARI_BACKEND_ENV_FILE ?? '/home/matt/.config/ari/backend.env';
const required = (env, key) => {
  const value = env[key]?.trim();
  if (!value) throw new Error(`Missing backend configuration: ${key}`);
  return value;
};

/** Load a private dotenv file without logging values or exporting secrets to clients. */
export async function loadBackendConfig(path = ENV_PATH) {
  const content = await readFile(resolve(path), 'utf8');
  const parsed = {};
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && !match[1].startsWith('EXPO_PUBLIC_')) parsed[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  const env = { ...parsed, ...process.env };
  const storageProvider = env.STORAGE_PROVIDER ?? 'r2';
  const ttsProvider = env.TTS_PROVIDER ?? 'elevenlabs';
  const intelligenceProvider = env.INTELLIGENCE_PROVIDER ?? 'gemini';
  if (!['r2', 'mock'].includes(storageProvider) || !['elevenlabs', 'mock'].includes(ttsProvider) || !['gemini', 'groq', 'mock'].includes(intelligenceProvider)) throw new Error('Unsupported backend provider selection.');
  const demo = env.ARI_DEMO_MODE !== 'false';
  return Object.freeze({
    demo,
    storageProvider,
    ttsProvider,
    intelligenceProvider,
    r2: { bucket: env.R2_BUCKET ?? 'ari-audio', endpoint: required(env, 'R2_ENDPOINT'), accessKeyId: required(env, 'R2_ACCESS_KEY_ID'), secretAccessKey: required(env, 'R2_SECRET_ACCESS_KEY'), region: env.R2_REGION ?? 'auto' },
    elevenLabs: { apiKey: required(env, 'ELEVENLABS_API_KEY'), modelId: env.ELEVENLABS_MODEL_ID ?? 'eleven_multilingual_v2', defaultVoiceId: env.ELEVENLABS_VOICE_ID ?? '' },
    gemini: { apiKey: env.GEMINI_API_KEY ?? '', model: env.GEMINI_MODEL ?? 'gemini-3.8-flash' },
    groq: { apiKey: env.GROQ_API_KEY ?? '', model: env.GROQ_MODEL ?? 'whisper-large-v3-turbo' },
    livekit: { url: required(env, 'LIVEKIT_URL'), apiKey: required(env, 'LIVEKIT_API_KEY'), apiSecret: required(env, 'LIVEKIT_API_SECRET') },
    retentionDays: Number(env.ARI_RECORDING_RETENTION_DAYS ?? 30),
    storageLimitBytes: Number(env.ARI_STORAGE_LIMIT_GB ?? 8) * 1024 ** 3,
    liveProcessingEnabled: env.ARI_LIVE_PROCESSING_ENABLED === 'true',
  });
}

/** Explicit allowlist; never serialize backend config wholesale. */
export function publicRuntimeStatus(config) {
  return { demo: config.demo, storageConfigured: Boolean(config.r2.bucket), speechConfigured: Boolean(config.elevenLabs.apiKey), intelligenceProvider: config.intelligenceProvider, liveProcessingEnabled: config.liveProcessingEnabled };
}
