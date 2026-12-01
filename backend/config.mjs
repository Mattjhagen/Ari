import { readFile } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { isIP } from 'node:net';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const ENV_PATH = process.env.ARI_BACKEND_ENV_FILE ?? resolve(homedir(), '.config', 'ari', 'backend.env');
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
function connectMemberships(env) {
  const raw = env.ARI_CONNECT_MEMBERSHIPS_JSON?.trim();
  if (!raw) return Object.freeze({});
  let parsed;
  try { parsed = JSON.parse(raw); } catch { throw new Error('ARI_CONNECT_MEMBERSHIPS_JSON must be valid JSON.'); }
  if (!parsed || Array.isArray(parsed) || typeof parsed !== 'object' || Object.keys(parsed).length > 500) throw new Error('Connect memberships configuration is invalid.');
  const output = {};
  for (const [account, destinations] of Object.entries(parsed)) {
    if (!/^[A-Za-z0-9._:@-]{1,128}$/.test(account) || !Array.isArray(destinations) || destinations.length > 100) throw new Error('Connect memberships configuration is invalid.');
    const ids = new Set();
    output[account] = Object.freeze(destinations.map(item => {
      if (!item || Array.isArray(item) || typeof item !== 'object' || Object.keys(item).some(key => !['id', 'label', 'kind', 'room'].includes(key)) || !/^[A-Za-z0-9._:@-]{1,128}$/.test(item.id ?? '') || ids.has(item.id) || typeof item.label !== 'string' || !item.label.trim() || item.label.length > 100 || !['person', 'group', 'team', 'region'].includes(item.kind) || typeof item.room !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/.test(item.room)) throw new Error('Connect membership entry is invalid.');
      ids.add(item.id);
      return Object.freeze({ id: item.id, label: item.label.trim(), kind: item.kind, room: item.room });
    }));
  }
  return Object.freeze(output);
}

/** Load a private dotenv file without logging values or exporting secrets to clients. */
export async function loadBackendConfig(path = ENV_PATH, runtimeEnv = process.env) {
  const content = await readFile(resolve(path), 'utf8');
  const parsed = {};
  for (const line of content.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && !match[1].startsWith('EXPO_PUBLIC_')) parsed[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
  const env = { ...parsed, ...runtimeEnv };
  const storageProvider = env.STORAGE_PROVIDER ?? 'r2';
  const ttsProvider = env.TTS_PROVIDER ?? 'elevenlabs';
  const intelligenceProvider = env.INTELLIGENCE_PROVIDER ?? 'gemini';
  const demo = env.ARI_DEMO_MODE !== 'false';
  const transcriptionProvider = env.TRANSCRIPTION_PROVIDER ?? 'gemini';
  const analysisProvider = env.ANALYSIS_PROVIDER ?? intelligenceProvider;
  const chatProvider = env.CHAT_PROVIDER ?? 'disabled';
  if (!['r2', 'mock'].includes(storageProvider) || !['elevenlabs', 'mock'].includes(ttsProvider) || !['gemini', 'openai', 'groq', 'mock'].includes(intelligenceProvider) || !['gemini', 'groq'].includes(transcriptionProvider) || !['gemini', 'openai', 'groq'].includes(analysisProvider) || !['disabled', 'gemini', 'openai', 'groq'].includes(chatProvider)) throw new Error('Unsupported backend provider selection. Runtime AI inference must use an enabled cloud adapter.');
  const openaiApiKey = env.OPENAI_API_KEY?.trim() ?? '';
  const openaiReasoningModel = env.OPENAI_REASONING_MODEL?.trim() ?? '';
  const openaiAnalysisModel = env.OPENAI_ANALYSIS_MODEL?.trim() || openaiReasoningModel;
  const openaiChatModel = env.OPENAI_CHAT_MODEL?.trim() || openaiReasoningModel;
  const openaiTimeoutMs = Number(env.OPENAI_TIMEOUT_MS ?? 45_000);
  const openaiOutputTokens = Number(env.OPENAI_MAX_OUTPUT_TOKENS ?? 1200);
  const geminiModel = env.GEMINI_MODEL?.trim() ?? '';
  const geminiFallbackModels = (env.GEMINI_FALLBACK_MODELS ?? '').split(',').map(value => value.trim()).filter(Boolean);
  const geminiTimeoutMs = Number(env.GEMINI_TIMEOUT_MS ?? 45_000);
  const geminiOutputTokens = Number(env.GEMINI_MAX_OUTPUT_TOKENS ?? 1200);
  const groqReasoningModel = env.GROQ_REASONING_MODEL?.trim() ?? '';
  const groqTimeoutMs = Number(env.GROQ_TIMEOUT_MS ?? 30_000);
  const groqOutputTokens = Number(env.GROQ_MAX_OUTPUT_TOKENS ?? 1200);
  if (geminiFallbackModels.length > 2 || [geminiModel, ...geminiFallbackModels].some(model => model && !/^[A-Za-z0-9._-]{1,100}$/.test(model))) throw new Error('Gemini model configuration is invalid or exceeds the bounded fallback count.');
  if (!Number.isInteger(geminiTimeoutMs) || geminiTimeoutMs < 1000 || geminiTimeoutMs > 120_000 || !Number.isInteger(geminiOutputTokens) || geminiOutputTokens < 64 || geminiOutputTokens > 4096) throw new Error('Gemini request bounds are invalid.');
  const authorizedCloudProviderIds = idList(env, 'ARI_AUTHORIZED_CLOUD_PROVIDERS');
  if (authorizedCloudProviderIds.some(provider => !['gemini', 'openai', 'groq', 'together', 'fireworks', 'deepgram', 'elevenlabs'].includes(provider))) throw new Error('ARI_AUTHORIZED_CLOUD_PROVIDERS contains an unsupported provider identifier.');
  if ((analysisProvider === 'openai' || chatProvider === 'openai') && (!openaiApiKey || !/^[A-Za-z0-9][A-Za-z0-9._-]{0,100}$/.test(analysisProvider === 'openai' ? openaiAnalysisModel : openaiChatModel))) throw new Error('OpenAI selection requires a backend API key and an explicitly configured model.');
  if ((analysisProvider === 'groq' || chatProvider === 'groq' || intelligenceProvider === 'groq') && (!env.GROQ_API_KEY?.trim() || !/^[A-Za-z0-9][A-Za-z0-9._/-]{0,120}$/.test(groqReasoningModel))) throw new Error('Groq reasoning selection requires a backend API key and an explicitly configured reasoning model.');
  if (transcriptionProvider === 'groq' && (!env.GROQ_API_KEY?.trim() || !/^[A-Za-z0-9][A-Za-z0-9._/-]{0,120}$/.test(env.GROQ_TRANSCRIPTION_MODEL?.trim() ?? ''))) throw new Error('Groq transcription selection requires a backend API key and an explicitly configured transcription model.');
  if (!Number.isInteger(groqTimeoutMs) || groqTimeoutMs < 1000 || groqTimeoutMs > 120_000 || !Number.isInteger(groqOutputTokens) || groqOutputTokens < 64 || groqOutputTokens > 8192) throw new Error('Groq request bounds are invalid.');
  if (!Number.isInteger(openaiTimeoutMs) || openaiTimeoutMs < 1000 || openaiTimeoutMs > 180_000 || !Number.isInteger(openaiOutputTokens) || openaiOutputTokens < 64 || openaiOutputTokens > 8192) throw new Error('OpenAI request bounds are invalid.');
  const configuredRegistry = env.ARI_INTEL_SOURCE_REGISTRY?.trim();
  const researchSourceRegistry = resolve(configuredRegistry || fileURLToPath(new URL('./research/sources.json', import.meta.url)));
  const apiTokenSecret = env.ARI_API_TOKEN_SECRET?.trim() ?? '';
  if (apiTokenSecret && apiTokenSecret.length < 32) throw new Error('ARI_API_TOKEN_SECRET must contain at least 32 characters.');
  const authMode = env.ARI_AUTH_MODE?.trim() || 'development';
  if (!['development', 'entra'].includes(authMode)) throw new Error('ARI_AUTH_MODE must be development or entra.');
  if (runtimeEnv.NODE_ENV === 'production' && authMode !== 'entra') throw new Error('Production backend startup requires Microsoft Entra authentication; development bearer tokens are disabled.');
  const entra = {
    enabled: authMode === 'entra',
    apiAudience: env.ARI_ENTRA_API_AUDIENCE?.trim() ?? '',
    mobileClientIds: idList(env, 'ARI_ENTRA_MOBILE_CLIENT_IDS'),
    allowedTenantIds: idList(env, 'ARI_ENTRA_ALLOWED_TENANTS').map(value => value.toLowerCase()),
  };
  if (entra.enabled) {
    const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    if (!uuid.test(entra.apiAudience) || entra.mobileClientIds.length === 0 || entra.mobileClientIds.some(value => !uuid.test(value)) || entra.allowedTenantIds.length === 0 || entra.allowedTenantIds.some(value => !uuid.test(value))) throw new Error('Entra authentication requires an API client ID, approved mobile client IDs, and an explicit tenant allowlist.');
  }
  const configuredJobDirectory = env.ARI_JOB_DIRECTORY ?? '/var/lib/ari/jobs';
  if (!isAbsolute(configuredJobDirectory)) throw new Error('ARI_JOB_DIRECTORY must be absolute.');
  const jobDirectory = resolve(configuredJobDirectory);
  const cloudProviderCallsEnabled = env.ARI_CLOUD_PROVIDER_CALLS_ENABLED === 'true';
  const fieldCaptureEnabled = env.ARI_FIELD_CAPTURE_ENABLED === 'true';
  const fieldUploadEnabled = env.ARI_FIELD_UPLOAD_ENABLED === 'true';
  const fieldProcessingEnabled = env.ARI_FIELD_PROCESSING_ENABLED === 'true';
  const fieldRetentionDays = Number(env.ARI_FIELD_RECORDING_RETENTION_DAYS ?? env.ARI_RECORDING_RETENTION_DAYS ?? 30);
  if (!Number.isInteger(fieldRetentionDays) || fieldRetentionDays < 1 || fieldRetentionDays > 365) throw new Error('ARI_FIELD_RECORDING_RETENTION_DAYS must be between 1 and 365.');
  const usageNumbers = ['ARI_USAGE_MAX_USD_MICROS', 'ARI_USAGE_ACCOUNT_DAILY_USD_MICROS', 'ARI_USAGE_ACCOUNT_MONTHLY_USD_MICROS', 'ARI_USAGE_ORG_DAILY_USD_MICROS', 'ARI_USAGE_ORG_MONTHLY_USD_MICROS'];
  const parsedUsage = Object.fromEntries(usageNumbers.map(key => [key, Number(env[key] ?? 0)]));
  const usageLedgerReady = usageNumbers.every(key => Number.isSafeInteger(parsedUsage[key]) && parsedUsage[key] > 0);
  if (cloudProviderCallsEnabled && (!usageLedgerReady || !env.ARI_AUTHORIZED_CLOUD_PROVIDERS?.trim())) throw new Error('Cloud provider calls require explicit provider authorization and complete durable usage budget limits.');
  const connectMembershipsByAccount = connectMemberships(env);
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
    transcriptionProvider,
    analysisProvider,
    chatProvider,
    researchSourceRegistry,
    r2: { bucket: env.R2_BUCKET ?? 'ari-audio', endpoint: required(env, 'R2_ENDPOINT'), accessKeyId: required(env, 'R2_ACCESS_KEY_ID'), secretAccessKey: required(env, 'R2_SECRET_ACCESS_KEY'), region: env.R2_REGION ?? 'auto' },
    elevenLabs: { apiKey: required(env, 'ELEVENLABS_API_KEY'), modelId: env.ELEVENLABS_MODEL_ID ?? 'eleven_multilingual_v2', defaultVoiceId: env.ELEVENLABS_VOICE_ID ?? '' },
    gemini: { apiKey: env.GEMINI_API_KEY ?? '', model: geminiModel, fallbackModels: geminiFallbackModels, timeoutMs: geminiTimeoutMs, outputTokens: geminiOutputTokens },
    openai: { apiKey: openaiApiKey, reasoningModel: openaiReasoningModel, analysisModel: openaiAnalysisModel, chatModel: openaiChatModel, timeoutMs: openaiTimeoutMs, outputTokens: openaiOutputTokens },
    groq: { apiKey: env.GROQ_API_KEY?.trim() ?? '', model: env.GROQ_TRANSCRIPTION_MODEL?.trim() ?? 'whisper-large-v3-turbo', reasoningModel: groqReasoningModel, timeoutMs: groqTimeoutMs, outputTokens: groqOutputTokens },
    together: { apiKey: env.TOGETHER_API_KEY?.trim() ?? '', reasoningModel: env.TOGETHER_REASONING_MODEL?.trim() ?? '', transcriptionModel: env.TOGETHER_TRANSCRIPTION_MODEL?.trim() ?? '' },
    fireworks: { apiKey: env.FIREWORKS_API_KEY?.trim() ?? '', reasoningModel: env.FIREWORKS_REASONING_MODEL?.trim() ?? '', transcriptionModel: env.FIREWORKS_TRANSCRIPTION_MODEL?.trim() ?? '' },
    deepgram: { apiKey: env.DEEPGRAM_API_KEY?.trim() ?? '', transcriptionModel: env.DEEPGRAM_TRANSCRIPTION_MODEL?.trim() ?? '' },
    cloudProviderCallsEnabled,
    providerSmokeAuthorized: env.ARI_PROVIDER_SMOKE_AUTHORIZED === 'true',
    authorizedCloudProviders: new Set(authorizedCloudProviderIds),
    livekit: { enabled: env.ARI_LIVEKIT_ENABLED === 'true', url: env.LIVEKIT_URL?.trim() ?? '', apiKey: env.LIVEKIT_API_KEY?.trim() ?? '', apiSecret: env.LIVEKIT_API_SECRET?.trim() ?? '' },
    apiTokenSecret,
    authMode,
    entra: Object.freeze(entra),
    revokedTokenIds: new Set(idList(env, 'ARI_REVOKED_TOKEN_IDS')),
    syntheticProcessingEnabled: env.ARI_SYNTHETIC_PROCESSING_ENABLED === 'true',
    syntheticAccountIds: new Set(idList(env, 'ARI_SYNTHETIC_ACCOUNT_IDS')),
    fieldCaptureEnabled,
    fieldCaptureAccountIds: new Set(idList(env, 'ARI_FIELD_CAPTURE_ACCOUNT_IDS')),
    fieldUploadEnabled,
    fieldUploadAccountIds: new Set(idList(env, 'ARI_FIELD_UPLOAD_ACCOUNT_IDS')),
    fieldProcessingEnabled,
    fieldProcessingAccountIds: new Set(idList(env, 'ARI_FIELD_PROCESSING_ACCOUNT_IDS')),
    liveAccountIds: new Set(idList(env, 'ARI_LIVE_ACCOUNT_IDS')),
    apiPort,
    apiBindAddress,
    apiRequestsPerMinute: requestsPerMinute,
    apiUploadsPerHour: uploadsPerHour,
    maxRecordingDurationMs,
    maxUploadBytes,
    jobDirectory,
    usageLedger: usageLedgerReady ? { directory: resolve(env.ARI_USAGE_LEDGER_DIRECTORY ?? join(jobDirectory, 'usage-ledger')), maxUsdMicros: parsedUsage.ARI_USAGE_MAX_USD_MICROS, accountDailyUsdMicros: parsedUsage.ARI_USAGE_ACCOUNT_DAILY_USD_MICROS, accountMonthlyUsdMicros: parsedUsage.ARI_USAGE_ACCOUNT_MONTHLY_USD_MICROS, organizationDailyUsdMicros: parsedUsage.ARI_USAGE_ORG_DAILY_USD_MICROS, organizationMonthlyUsdMicros: parsedUsage.ARI_USAGE_ORG_MONTHLY_USD_MICROS } : null,
    elevenLabsCostMicrosPerThousandChars: Number.isSafeInteger(Number(env.ELEVENLABS_USD_MICROS_PER_THOUSAND_CHARS)) && Number(env.ELEVENLABS_USD_MICROS_PER_THOUSAND_CHARS) > 0 ? Number(env.ELEVENLABS_USD_MICROS_PER_THOUSAND_CHARS) : null,
    connectMembershipsByAccount,
    availableVoiceIds: (env.ARI_AVAILABLE_VOICE_IDS ?? 'SAz9YHcvj6GT2YYXdXww').split(',').map(value => value.trim()).filter(Boolean),
    developmentVoiceId: env.ARI_DEVELOPMENT_VOICE_ID ?? 'SAz9YHcvj6GT2YYXdXww',
    retentionDays: Number(env.ARI_RECORDING_RETENTION_DAYS ?? 30),
    fieldRetentionDays,
    storageLimitBytes: Number(env.ARI_STORAGE_LIMIT_GB ?? 8) * 1024 ** 3,
    spokenDebriefEnabled: env.ARI_SPOKEN_DEBRIEF_ENABLED === 'true',
    liveProcessingEnabled: env.ARI_LIVE_PROCESSING_ENABLED === 'true',
  });
}

/** Explicit allowlist; never serialize backend config wholesale. */
export function publicRuntimeStatus(config) {
  return { demo: config.demo, storageConfigured: Boolean(config.r2.bucket), speechConfigured: Boolean(config.elevenLabs.apiKey), intelligenceProvider: config.intelligenceProvider, liveProcessingEnabled: config.liveProcessingEnabled };
}
