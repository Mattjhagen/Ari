import { readFile } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';
import { isIP } from 'node:net';

const ENV_PATH = process.env.ARI_BACKEND_ENV_FILE ?? '/home/matt/.config/ari/backend.env';
const required = (env, key) => {
  const value = env[key]?.trim();
  if (!value) throw new Error(`Missing backend configuration: ${key}`);
  return value;
};
const idList = (env, key) => {
  const values = (env[key] ?? '').split(',').map(value => value.trim()).filter(Boolean);
  if (values.some(value => !/^[A-Za-z0-9._:@-]{1,128}$/.test(value))) throw new Error(`Invalid identifier in backend configuration: ${key}`);
  return [...new Set(values)];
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
  const apiTokenSecret = env.ARI_API_TOKEN_SECRET?.trim() ?? '';
  if (apiTokenSecret && apiTokenSecret.length < 32) throw new Error('ARI_API_TOKEN_SECRET must contain at least 32 characters.');
  const configuredJobDirectory = env.ARI_JOB_DIRECTORY ?? '/var/lib/ari/jobs';
  if (!isAbsolute(configuredJobDirectory)) throw new Error('ARI_JOB_DIRECTORY must be absolute.');
  const jobDirectory = resolve(configuredJobDirectory);
  const repositoryRelative = relative(resolve(process.cwd()), jobDirectory);
  if (!repositoryRelative || (repositoryRelative !== '..' && !repositoryRelative.startsWith(`..${sep}`))) throw new Error('ARI_JOB_DIRECTORY must be outside the application repository.');
  const requestsPerMinute = Number(env.ARI_API_REQUESTS_PER_MINUTE ?? 120);
  const uploadsPerHour = Number(env.ARI_API_UPLOADS_PER_HOUR ?? 12);
  if (!Number.isInteger(requestsPerMinute) || requestsPerMinute < 1 || requestsPerMinute > 10_000 || !Number.isInteger(uploadsPerHour) || uploadsPerHour < 1 || uploadsPerHour > 1_000) throw new Error('API rate limits are invalid.');
  const apiPort = Number(env.ARI_API_PORT ?? 8787);
  const apiBindAddress = env.ARI_API_BIND_ADDRESS ?? '127.0.0.1';
  if (!Number.isInteger(apiPort) || apiPort < 1024 || apiPort > 65535) throw new Error('ARI_API_PORT must be an unprivileged valid port.');
  const loopback = apiBindAddress === '::1' || (isIP(apiBindAddress) === 4 && apiBindAddress.startsWith('127.'));
  if (!loopback) throw new Error('Ari API must bind to loopback; expose it only through an approved HTTPS proxy or tunnel.');
  const maxRecordingDurationMs = Number(env.ARI_MAX_RECORDING_DURATION_MINUTES ?? 10) * 60_000;
  const maxUploadBytes = Number(env.ARI_MAX_UPLOAD_BYTES ?? 15 * 1024 * 1024);
  if (!Number.isSafeInteger(maxRecordingDurationMs) || maxRecordingDurationMs < 60_000 || maxRecordingDurationMs > 60 * 60_000 || !Number.isSafeInteger(maxUploadBytes) || maxUploadBytes < 1024 || maxUploadBytes > 100 * 1024 * 1024) throw new Error('Recording limits are invalid.');
  return Object.freeze({
    demo,
    storageProvider,
    ttsProvider,
    intelligenceProvider,
    r2: { bucket: env.R2_BUCKET ?? 'ari-audio', endpoint: required(env, 'R2_ENDPOINT'), accessKeyId: required(env, 'R2_ACCESS_KEY_ID'), secretAccessKey: required(env, 'R2_SECRET_ACCESS_KEY'), region: env.R2_REGION ?? 'auto' },
    elevenLabs: { apiKey: required(env, 'ELEVENLABS_API_KEY'), modelId: env.ELEVENLABS_MODEL_ID ?? 'eleven_multilingual_v2', defaultVoiceId: env.ELEVENLABS_VOICE_ID ?? '' },
    gemini: { apiKey: env.GEMINI_API_KEY ?? '', model: env.GEMINI_MODEL ?? '', fallbackModels: (env.GEMINI_FALLBACK_MODELS ?? '').split(',').map(value => value.trim()).filter(Boolean) },
    groq: { apiKey: env.GROQ_API_KEY ?? '', model: env.GROQ_MODEL ?? 'whisper-large-v3-turbo' },
    livekit: { url: required(env, 'LIVEKIT_URL'), apiKey: required(env, 'LIVEKIT_API_KEY'), apiSecret: required(env, 'LIVEKIT_API_SECRET') },
    apiTokenSecret,
    revokedTokenIds: new Set(idList(env, 'ARI_REVOKED_TOKEN_IDS')),
    syntheticProcessingEnabled: env.ARI_SYNTHETIC_PROCESSING_ENABLED === 'true',
    syntheticAccountIds: new Set(idList(env, 'ARI_SYNTHETIC_ACCOUNT_IDS')),
    liveAccountIds: new Set(idList(env, 'ARI_LIVE_ACCOUNT_IDS')),
    apiPort,
    apiBindAddress,
    apiRequestsPerMinute: requestsPerMinute,
    apiUploadsPerHour: uploadsPerHour,
    maxRecordingDurationMs,
    maxUploadBytes,
    jobDirectory,
    availableVoiceIds: (env.ARI_AVAILABLE_VOICE_IDS ?? 'SAz9YHcvj6GT2YYXdXww').split(',').map(value => value.trim()).filter(Boolean),
    developmentVoiceId: env.ARI_DEVELOPMENT_VOICE_ID ?? 'SAz9YHcvj6GT2YYXdXww',
    retentionDays: Number(env.ARI_RECORDING_RETENTION_DAYS ?? 30),
    storageLimitBytes: Number(env.ARI_STORAGE_LIMIT_GB ?? 8) * 1024 ** 3,
    liveProcessingEnabled: env.ARI_LIVE_PROCESSING_ENABLED === 'true',
  });
}

/** Explicit allowlist; never serialize backend config wholesale. */
export function publicRuntimeStatus(config) {
  return { demo: config.demo, storageConfigured: Boolean(config.r2.bucket), speechConfigured: Boolean(config.elevenLabs.apiKey), intelligenceProvider: config.intelligenceProvider, liveProcessingEnabled: config.liveProcessingEnabled };
}
