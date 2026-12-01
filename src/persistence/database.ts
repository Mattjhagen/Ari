import * as SQLite from 'expo-sqlite';
import * as Crypto from 'expo-crypto';
import type { FieldConfig, OutboxEvent } from '@/domain/types';
import { DEFAULT_CONFIG, isValidConfig } from '@/config/defaults';
import type { IntelArticle, IntelPreferences } from '@/services/ariApi';
import { isUploadEligible } from '@/services/recordingPolicy';

const DB_NAME = 'mmg-field.db';
const LATEST_SCHEMA = 9;
let database: SQLite.SQLiteDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export async function openDatabase() {
  if (!database) database = await SQLite.openDatabaseAsync(DB_NAME);
  return database;
}

export async function migrateDatabase() {
  const db = await openDatabase();
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS schema_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS local_profile (
      account_id TEXT PRIMARY KEY NOT NULL, display_name TEXT NOT NULL, role TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS app_config (
      account_id TEXT PRIMARY KEY NOT NULL, config_json TEXT NOT NULL, config_version INTEGER NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS activity_events (
      id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL, type TEXT NOT NULL, payload_json TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outbox (
      id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL, event_type TEXT NOT NULL, payload_json TEXT NOT NULL,
      created_at TEXT NOT NULL, sync_state TEXT NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS recording_sessions (
      id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL, created_at TEXT NOT NULL, ended_at TEXT,
      duration_ms INTEGER NOT NULL DEFAULT 0, local_uri TEXT, upload_state TEXT NOT NULL, processing_state TEXT NOT NULL,
      transcript TEXT, coaching_json TEXT, debrief_uri TEXT, attempts INTEGER NOT NULL DEFAULT 0, last_error TEXT
    );
    CREATE TABLE IF NOT EXISTS field_sessions (
      id TEXT PRIMARY KEY NOT NULL, account_id TEXT NOT NULL, started_at TEXT NOT NULL, ended_at TEXT,
      created_at TEXT NOT NULL, UNIQUE(id, account_id)
    );
    CREATE INDEX IF NOT EXISTS field_sessions_account_active ON field_sessions(account_id, ended_at, started_at);
    CREATE TABLE IF NOT EXISTS intel_articles (
      account_id TEXT NOT NULL, article_id TEXT NOT NULL, article_json TEXT NOT NULL, published_at TEXT NOT NULL, cached_at TEXT NOT NULL,
      PRIMARY KEY (account_id, article_id)
    );
    CREATE TABLE IF NOT EXISTS intel_preferences (
      account_id TEXT PRIMARY KEY NOT NULL, preferences_json TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS intel_pending_actions (
      account_id TEXT NOT NULL, action_key TEXT NOT NULL, action_json TEXT NOT NULL, sync_state TEXT NOT NULL, updated_at TEXT NOT NULL,
      PRIMARY KEY (account_id, action_key)
    );
  `);
  for (const statement of [
    'ALTER TABLE recording_sessions ADD COLUMN field_session_id TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN upload_checksum TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN job_id TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN next_retry_at TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN voice_id TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN voice_speed REAL',
    'ALTER TABLE recording_sessions ADD COLUMN transcript_segments_json TEXT',
    "ALTER TABLE recording_sessions ADD COLUMN audio_scope TEXT NOT NULL DEFAULT 'unverified'",
    'ALTER TABLE recording_sessions ADD COLUMN audio_route TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN title TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN outcome TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN training_relevance TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN categories_json TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN language TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN transcription_provenance_json TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN analysis_provenance_json TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN consent_acknowledged_at TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN field_upload_consent_at TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN location_latitude REAL',
    'ALTER TABLE recording_sessions ADD COLUMN location_longitude REAL',
    'ALTER TABLE recording_sessions ADD COLUMN location_accuracy_m REAL',
    'ALTER TABLE recording_sessions ADD COLUMN estimated_address TEXT',
    'ALTER TABLE recording_sessions ADD COLUMN address_confidence REAL',
    'ALTER TABLE recording_sessions ADD COLUMN follow_up TEXT',
  ]) { try { await db.execAsync(statement); } catch (error) { if (!(error instanceof Error) || !error.message.includes('duplicate column name')) throw error; } }
  await db.execAsync(`INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('version', '${LATEST_SCHEMA}');`);
}

export type TranscriptSegment = { startMs: number; endMs: number; speaker: string; text: string };
export type RecordingSession = { id: string; accountId: string; fieldSessionId?: string; createdAt: string; endedAt?: string; durationMs: number; localUri?: string; uploadState: string; processingState: string; transcript?: string; transcriptSegments?: TranscriptSegment[]; coaching?: Record<string, unknown>; debriefUri?: string; attempts: number; lastError?: string; uploadChecksum?: string; jobId?: string; nextRetryAt?: string; voiceId?: string; voiceSpeed?: number; audioScope?: 'synthetic' | 'field-consented' | 'unverified'; consentAcknowledgedAt?: string; fieldUploadConsentAt?: string; audioRoute?: string; locationLatitude?: number; locationLongitude?: number; locationAccuracyM?: number; estimatedAddress?: string; addressConfidence?: number; title?: string; outcome?: string; followUp?: string; trainingRelevance?: string; categories?: string[]; language?: string; transcriptionProvenance?: Record<string, unknown>; analysisProvenance?: Record<string, unknown> };

/** One local working period may contain multiple explicitly started/stopped interactions. */
export async function getOrCreateFieldSession(accountId: string, startedAt = new Date()) {
  if (!accountId) throw new Error('Field session requires an authenticated account.');
  const db = await openDatabase(); const timestamp = startedAt.toISOString();
  return serializeWrite(async () => {
    let sessionId = '';
    await withWriteTransaction(db, async txn => {
      const active = await txn.getFirstAsync<{ id: string; started_at: string }>('SELECT id, started_at FROM field_sessions WHERE account_id = ? AND ended_at IS NULL ORDER BY started_at DESC LIMIT 1', accountId);
      if (active && Date.parse(timestamp) - Date.parse(active.started_at) < 18 * 60 * 60_000) { sessionId = active.id; return; }
      if (active) await txn.runAsync('UPDATE field_sessions SET ended_at = ? WHERE id = ? AND account_id = ?', timestamp, active.id, accountId);
      sessionId = `field_${Crypto.randomUUID()}`;
      await txn.runAsync('INSERT INTO field_sessions (id, account_id, started_at, created_at) VALUES (?, ?, ?, ?)', sessionId, accountId, timestamp, timestamp);
    });
    return sessionId;
  });
}
export async function saveRecordingSession(session: RecordingSession) {
  const db = await openDatabase();
  await serializeWrite(() => db.runAsync(`INSERT OR REPLACE INTO recording_sessions (id, account_id, field_session_id, created_at, ended_at, duration_ms, local_uri, upload_state, processing_state, transcript, coaching_json, debrief_uri, attempts, last_error, upload_checksum, job_id, next_retry_at, voice_id, voice_speed, transcript_segments_json, audio_scope, audio_route, title, outcome, training_relevance, categories_json, language, transcription_provenance_json, analysis_provenance_json, consent_acknowledged_at, field_upload_consent_at, location_latitude, location_longitude, location_accuracy_m, estimated_address, address_confidence, follow_up) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, session.id, session.accountId, session.fieldSessionId ?? null, session.createdAt, session.endedAt ?? null, session.durationMs, session.localUri ?? null, session.uploadState, session.processingState, session.transcript ?? null, session.coaching ? JSON.stringify(session.coaching) : null, session.debriefUri ?? null, session.attempts, session.lastError ?? null, session.uploadChecksum ?? null, session.jobId ?? null, session.nextRetryAt ?? null, session.voiceId ?? null, session.voiceSpeed ?? null, session.transcriptSegments ? JSON.stringify(session.transcriptSegments) : null, session.audioScope ?? 'unverified', session.audioRoute ?? null, session.title ?? null, session.outcome ?? null, session.trainingRelevance ?? null, session.categories ? JSON.stringify(session.categories) : null, session.language ?? null, session.transcriptionProvenance ? JSON.stringify(session.transcriptionProvenance) : null, session.analysisProvenance ? JSON.stringify(session.analysisProvenance) : null, session.consentAcknowledgedAt ?? null, session.fieldUploadConsentAt ?? null, session.locationLatitude ?? null, session.locationLongitude ?? null, session.locationAccuracyM ?? null, session.estimatedAddress ?? null, session.addressConfidence ?? null, session.followUp ?? null).then(() => undefined));
}
export async function listRecordingSessions(accountId: string): Promise<RecordingSession[]> {
  const db = await openDatabase();
  const rows = await db.getAllAsync<{id:string;account_id:string;field_session_id:string|null;created_at:string;ended_at:string|null;duration_ms:number;local_uri:string|null;upload_state:string;processing_state:string;transcript:string|null;coaching_json:string|null;debrief_uri:string|null;attempts:number;last_error:string|null;upload_checksum:string|null;job_id:string|null;next_retry_at:string|null;voice_id:string|null;voice_speed:number|null;transcript_segments_json:string|null;audio_scope:string;audio_route:string|null;title:string|null;outcome:string|null;training_relevance:string|null;categories_json:string|null;language:string|null;transcription_provenance_json:string|null;analysis_provenance_json:string|null;consent_acknowledged_at:string|null;field_upload_consent_at:string|null;location_latitude:number|null;location_longitude:number|null;location_accuracy_m:number|null;estimated_address:string|null;address_confidence:number|null;follow_up:string|null}>('SELECT * FROM recording_sessions WHERE account_id = ? ORDER BY created_at DESC', accountId);
  return rows.map(row => ({ id:row.id, accountId:row.account_id, fieldSessionId:row.field_session_id ?? undefined, createdAt:row.created_at, endedAt:row.ended_at ?? undefined, durationMs:row.duration_ms, localUri:row.local_uri ?? undefined, uploadState:row.upload_state, processingState:row.processing_state, transcript:row.transcript ?? undefined, transcriptSegments:row.transcript_segments_json ? JSON.parse(row.transcript_segments_json) : undefined, coaching:row.coaching_json ? JSON.parse(row.coaching_json) : undefined, debriefUri:row.debrief_uri ?? undefined, attempts:row.attempts, lastError:row.last_error ?? undefined, uploadChecksum:row.upload_checksum ?? undefined, jobId:row.job_id ?? undefined, nextRetryAt:row.next_retry_at ?? undefined, voiceId:row.voice_id ?? undefined, voiceSpeed:row.voice_speed ?? undefined, audioScope:row.audio_scope as RecordingSession['audioScope'], consentAcknowledgedAt:row.consent_acknowledged_at ?? undefined, fieldUploadConsentAt:row.field_upload_consent_at ?? undefined, audioRoute:row.audio_route ?? undefined, locationLatitude:row.location_latitude ?? undefined, locationLongitude:row.location_longitude ?? undefined, locationAccuracyM:row.location_accuracy_m ?? undefined, estimatedAddress:row.estimated_address ?? undefined, addressConfidence:row.address_confidence ?? undefined, followUp:row.follow_up ?? undefined, title:row.title ?? undefined, outcome:row.outcome ?? undefined, trainingRelevance:row.training_relevance ?? undefined, categories:row.categories_json ? JSON.parse(row.categories_json) : undefined, language:row.language ?? undefined, transcriptionProvenance:row.transcription_provenance_json ? JSON.parse(row.transcription_provenance_json) : undefined, analysisProvenance:row.analysis_provenance_json ? JSON.parse(row.analysis_provenance_json) : undefined }));
}

export async function cacheIntelArticles(accountId: string, articles: IntelArticle[]) {
  const db = await openDatabase(); const cachedAt = new Date().toISOString();
  await serializeWrite(() => withWriteTransaction(db, async txn => {
    for (const article of articles.slice(0, 100)) await txn.runAsync(
      'INSERT OR REPLACE INTO intel_articles (account_id, article_id, article_json, published_at, cached_at) VALUES (?, ?, ?, ?, ?)',
      accountId, article.id, JSON.stringify(article), article.publishedAt, cachedAt,
    );
    await txn.runAsync('DELETE FROM intel_articles WHERE account_id = ? AND article_id NOT IN (SELECT article_id FROM intel_articles WHERE account_id = ? ORDER BY published_at DESC LIMIT 300)', accountId, accountId);
  }));
}

export async function listCachedIntelArticles(accountId: string): Promise<IntelArticle[]> {
  const db = await openDatabase();
  const rows = await db.getAllAsync<{ article_json: string }>('SELECT article_json FROM intel_articles WHERE account_id = ? ORDER BY published_at DESC LIMIT 300', accountId);
  return rows.map(row => JSON.parse(row.article_json) as IntelArticle);
}

export async function saveLocalIntelPreferences(accountId: string, preferences: IntelPreferences) {
  const db = await openDatabase();
  await serializeWrite(() => db.runAsync('INSERT OR REPLACE INTO intel_preferences (account_id, preferences_json, updated_at) VALUES (?, ?, ?)', accountId, JSON.stringify(preferences), new Date().toISOString()).then(() => undefined));
}

export async function loadLocalIntelPreferences(accountId: string): Promise<IntelPreferences | null> {
  const db = await openDatabase();
  const row = await db.getFirstAsync<{ preferences_json: string }>('SELECT preferences_json FROM intel_preferences WHERE account_id = ?', accountId);
  return row ? JSON.parse(row.preferences_json) as IntelPreferences : null;
}

export async function queueLocalIntelAction(accountId: string, action: { articleId: string; action: 'save' | 'feedback' | 'follow-topic'; value: boolean | string }) {
  const db = await openDatabase(); const actionKey = `${action.articleId}:${action.action}`;
  await serializeWrite(() => db.runAsync('INSERT OR REPLACE INTO intel_pending_actions (account_id, action_key, action_json, sync_state, updated_at) VALUES (?, ?, ?, ?, ?)', accountId, actionKey, JSON.stringify(action), 'pending', new Date().toISOString()).then(() => undefined));
}

export async function listPendingIntelActions(accountId: string) {
  const db = await openDatabase();
  const rows = await db.getAllAsync<{ action_key: string; action_json: string }>("SELECT action_key, action_json FROM intel_pending_actions WHERE account_id = ? AND sync_state = 'pending' ORDER BY updated_at ASC LIMIT 200", accountId);
  return rows.map(row => ({ key: row.action_key, action: JSON.parse(row.action_json) as { articleId: string; action: 'save' | 'feedback' | 'follow-topic'; value: boolean | string } }));
}

export async function markIntelActionSynced(accountId: string, key: string) {
  const db = await openDatabase();
  await serializeWrite(() => db.runAsync("UPDATE intel_pending_actions SET sync_state = 'synced', updated_at = ? WHERE account_id = ? AND action_key = ?", new Date().toISOString(), accountId, key).then(() => undefined));
}

export async function listRetryableRecordingSessions(accountId: string) {
  const sessions = await listRecordingSessions(accountId);
  const now = Date.now();
  // Authorization and credential failures are terminal until a user retries;
  // do not wake the network queue repeatedly for a permanent 401/403.
  return sessions.filter(session => isUploadEligible(session.audioScope, session.fieldUploadConsentAt) && ['pending', 'uploading', 'upload_retryable'].includes(session.uploadState) && session.localUri && (!session.nextRetryAt || new Date(session.nextRetryAt).getTime() <= now));
}

export async function updateRecordingSession(id: string, accountId: string, changes: Partial<RecordingSession>) {
  const session = (await listRecordingSessions(accountId)).find(item => item.id === id);
  if (!session) throw new Error('Recording session not found for this account.');
  await saveRecordingSession({ ...session, ...changes, id, accountId });
}

export async function deleteRecordingSession(id: string, accountId: string) {
  const db = await openDatabase();
  await serializeWrite(() => db.runAsync('DELETE FROM recording_sessions WHERE id = ? AND account_id = ?', id, accountId).then(() => undefined));
}

export async function saveProfile(profile: { accountId: string; displayName: string; role: string }) {
  const db = await openDatabase();
  await serializeWrite(() => db.runAsync(
    `INSERT OR REPLACE INTO local_profile (account_id, display_name, role, updated_at) VALUES (?, ?, ?, ?)`,
    profile.accountId, profile.displayName, profile.role, new Date().toISOString(),
  ).then(() => undefined));
}

export async function saveLastKnownGoodConfig(accountId: string, config: FieldConfig) {
  if (!isValidConfig(config)) throw new Error('Config failed validation.');
  const db = await openDatabase();
  await serializeWrite(() => db.runAsync(
    `INSERT OR REPLACE INTO app_config (account_id, config_json, config_version, updated_at) VALUES (?, ?, ?, ?)`,
    accountId, JSON.stringify(config), config.configVersion, new Date().toISOString(),
  ).then(() => undefined));
}

export async function loadLastKnownGoodConfig(accountId: string): Promise<FieldConfig> {
  const db = await openDatabase();
  const row = await db.getFirstAsync<{ config_json: string }>('SELECT config_json FROM app_config WHERE account_id = ?', accountId);
  if (!row) {
    await saveLastKnownGoodConfig(accountId, DEFAULT_CONFIG);
    return DEFAULT_CONFIG;
  }
  try {
    const config: unknown = JSON.parse(row.config_json);
    if (isValidConfig(config)) return config;
  } catch {
    // Replace corrupt local configuration with a known-good account-scoped copy.
  }
  await saveLastKnownGoodConfig(accountId, DEFAULT_CONFIG);
  return DEFAULT_CONFIG;
}

export async function enqueueEvent(event: OutboxEvent) {
  const db = await openDatabase();
  await serializeWrite(() => withWriteTransaction(db, async (txn) => {
    const existing = await txn.getFirstAsync<{ account_id: string; event_type: string; payload_json: string }>('SELECT account_id, event_type, payload_json FROM outbox WHERE id = ?', event.id);
    if (existing && existing.account_id !== event.accountId) throw new Error('Event id already belongs to another account.');
    if (existing && (existing.event_type !== event.type || existing.payload_json !== JSON.stringify(event.payload))) throw new Error('Event id was reused with different content.');
    await txn.runAsync(
      `INSERT OR IGNORE INTO activity_events (id, account_id, type, payload_json, created_at) VALUES (?, ?, ?, ?, ?)`,
      event.id, event.accountId, event.type, JSON.stringify(event.payload), event.createdAt,
    );
    await txn.runAsync(
      `INSERT OR IGNORE INTO outbox (id, account_id, event_type, payload_json, created_at, sync_state, attempts) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      event.id, event.accountId, event.type, JSON.stringify(event.payload), event.createdAt, event.syncState, event.attempts,
    );
  }));
}

export async function listActivity(accountId: string): Promise<Array<{ id: string; type: string; payload: Record<string, unknown>; createdAt: string; syncState: string }>> {
  const db = await openDatabase();
  const rows = await db.getAllAsync<{ id: string; type: string; payload_json: string; created_at: string; sync_state: string }>('SELECT id, type, payload_json, created_at, COALESCE((SELECT sync_state FROM outbox WHERE outbox.id = activity_events.id), \'acknowledged\') as sync_state FROM activity_events WHERE account_id = ? ORDER BY created_at DESC', accountId);
  return rows.map((row) => ({ id: row.id, type: row.type, payload: JSON.parse(row.payload_json) as Record<string, unknown>, createdAt: row.created_at, syncState: row.sync_state }));
}

export async function countActivity(accountId: string) {
  const db = await openDatabase();
  const row = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM activity_events WHERE account_id = ?', accountId);
  return row?.count ?? 0;
}

export async function countPendingEvents(accountId: string) {
  const db = await openDatabase();
  const row = await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) as count FROM outbox WHERE account_id = ? AND sync_state = 'pending'`, accountId);
  return row?.count ?? 0;
}

export async function clearAccountData(accountId: string) {
  const db = await openDatabase();
  await serializeWrite(() => withWriteTransaction(db, async (txn) => {
    await txn.runAsync('DELETE FROM outbox WHERE account_id = ?', accountId);
    await txn.runAsync('DELETE FROM activity_events WHERE account_id = ?', accountId);
    await txn.runAsync('DELETE FROM local_profile WHERE account_id = ?', accountId);
    await txn.runAsync('DELETE FROM app_config WHERE account_id = ?', accountId);
    await txn.runAsync('DELETE FROM recording_sessions WHERE account_id = ?', accountId);
    await txn.runAsync('DELETE FROM intel_articles WHERE account_id = ?', accountId);
    await txn.runAsync('DELETE FROM intel_preferences WHERE account_id = ?', accountId);
    await txn.runAsync('DELETE FROM intel_pending_actions WHERE account_id = ?', accountId);
  }));
}

async function withWriteTransaction(db: SQLite.SQLiteDatabase, task: (txn: SQLite.SQLiteDatabase) => Promise<void>) {
  try {
    await db.withExclusiveTransactionAsync((txn) => task(txn));
  } catch (cause) {
    if (cause instanceof Error && cause.message.includes('not supported on web')) {
      await db.withTransactionAsync(() => task(db));
      return;
    }
    throw cause;
  }
}

function serializeWrite<T>(task: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(task, task);
  writeQueue = next.then(() => undefined, () => undefined);
  return next;
}

export function resetDatabaseForTests() {
  database = null;
}

export function setDatabaseForTests(value: SQLite.SQLiteDatabase) {
  database = value;
}
