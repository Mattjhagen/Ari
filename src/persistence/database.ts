import * as SQLite from 'expo-sqlite';
import type { FieldConfig, OutboxEvent } from '@/domain/types';
import { DEFAULT_CONFIG, isValidConfig } from '@/config/defaults';

const DB_NAME = 'mmg-field.db';
const LATEST_SCHEMA = 1;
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
    INSERT OR REPLACE INTO schema_meta (key, value) VALUES ('version', '${LATEST_SCHEMA}');
  `);
}

export type RecordingSession = { id: string; accountId: string; createdAt: string; endedAt?: string; durationMs: number; localUri: string; uploadState: string; processingState: string; transcript?: string; coaching?: Record<string, unknown>; debriefUri?: string; attempts: number; lastError?: string };
export async function saveRecordingSession(session: RecordingSession) {
  const db = await openDatabase();
  await serializeWrite(() => db.runAsync(`INSERT OR REPLACE INTO recording_sessions (id, account_id, created_at, ended_at, duration_ms, local_uri, upload_state, processing_state, transcript, coaching_json, debrief_uri, attempts, last_error) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, session.id, session.accountId, session.createdAt, session.endedAt ?? null, session.durationMs, session.localUri, session.uploadState, session.processingState, session.transcript ?? null, session.coaching ? JSON.stringify(session.coaching) : null, session.debriefUri ?? null, session.attempts, session.lastError ?? null).then(() => undefined));
}
export async function listRecordingSessions(accountId: string): Promise<RecordingSession[]> {
  const db = await openDatabase();
  const rows = await db.getAllAsync<{id:string;account_id:string;created_at:string;ended_at:string|null;duration_ms:number;local_uri:string;upload_state:string;processing_state:string;transcript:string|null;coaching_json:string|null;debrief_uri:string|null;attempts:number;last_error:string|null}>('SELECT * FROM recording_sessions WHERE account_id = ? ORDER BY created_at DESC', accountId);
  return rows.map(row => ({ id:row.id, accountId:row.account_id, createdAt:row.created_at, endedAt:row.ended_at ?? undefined, durationMs:row.duration_ms, localUri:row.local_uri, uploadState:row.upload_state, processingState:row.processing_state, transcript:row.transcript ?? undefined, coaching:row.coaching_json ? JSON.parse(row.coaching_json) : undefined, debriefUri:row.debrief_uri ?? undefined, attempts:row.attempts, lastError:row.last_error ?? undefined }));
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

function serializeWrite(task: () => Promise<void>) {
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
