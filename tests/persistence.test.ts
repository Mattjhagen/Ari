import { DEFAULT_CONFIG } from '@/config/defaults';
import type { FieldConfig, OutboxEvent } from '@/domain/types';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

import { clearAccountData, countActivity, countPendingEvents, enqueueEvent, loadLastKnownGoodConfig, saveLastKnownGoodConfig, setDatabaseForTests } from '@/persistence/database';

class MemoryDatabase {
  configs = new Map<string, { config_json: string }>();
  activities = new Map<string, { account_id: string; type: string; payload_json: string; created_at: string }>();
  outbox = new Map<string, { account_id: string; event_type: string; payload_json: string; sync_state: string }>();
  exclusiveTransactionCalls = 0;
  regularTransactionCalls = 0;
  async execAsync() {}
  async withTransactionAsync() { this.regularTransactionCalls += 1; throw new Error('unexpected non-exclusive transaction'); }
  async withExclusiveTransactionAsync(callback: (txn: MemoryDatabase) => Promise<void>) {
    this.exclusiveTransactionCalls += 1;
    const txn = Object.create(this) as MemoryDatabase;
    txn.runAsync = this.runAsync.bind(this);
    txn.getFirstAsync = this.getFirstAsync.bind(this);
    await callback(txn);
  }
  async runAsync(sql: string, ...args: unknown[]) {
    if (sql.includes('INSERT OR REPLACE INTO app_config')) this.configs.set(String(args[0]), { config_json: String(args[1]) });
    if (sql.includes('INSERT OR IGNORE INTO activity_events')) this.activities.set(String(args[0]), { account_id: String(args[1]), type: String(args[2]), payload_json: String(args[3]), created_at: String(args[4]) });
    if (sql.includes('INSERT OR IGNORE INTO outbox')) this.outbox.set(String(args[0]), { account_id: String(args[1]), event_type: String(args[2]), payload_json: String(args[3]), sync_state: String(args[5]) });
    return { changes: 1 };
  }
  async getFirstAsync<T>(sql: string, ...args: unknown[]) {
    if (sql.includes('FROM outbox WHERE id')) return this.outbox.get(String(args[0])) as T | undefined;
    if (sql.includes('FROM app_config')) return this.configs.get(String(args[0])) as T | undefined;
    if (sql.includes('COUNT(*)') && sql.includes('activity_events')) return { count: [...this.activities.values()].filter((row) => row.account_id === String(args[0])).length } as T;
    if (sql.includes('COUNT(*)') && sql.includes('outbox')) return { count: [...this.outbox.values()].filter((row) => row.account_id === String(args[0]) && row.sync_state === 'pending').length } as T;
    return undefined;
  }
  async getAllAsync() { return []; }
}

function event(accountId: string, id = 'evt-fixed'): OutboxEvent {
  return { id, accountId, type: 'activity.created', payload: { disposition: 'follow_up_requested' }, createdAt: '2026-11-27T00:00:00.000Z', syncState: 'pending', attempts: 0 };
}

describe('account-scoped persistence', () => {
  let db: MemoryDatabase;
  beforeEach(() => { db = new MemoryDatabase(); setDatabaseForTests(db as never); });
  afterEach(() => setDatabaseForTests(null as never));

  it('persists and validates a last-known-good config per account', async () => {
    const custom: FieldConfig = { ...DEFAULT_CONFIG, configVersion: 2 };
    await saveLastKnownGoodConfig('acct-a', custom);
    expect(await loadLastKnownGoodConfig('acct-a')).toEqual(custom);
    expect(await loadLastKnownGoodConfig('acct-b')).toEqual(DEFAULT_CONFIG);
    expect(db.configs.has('acct-b')).toBe(true);
    await expect(saveLastKnownGoodConfig('acct-a', { ...DEFAULT_CONFIG, appearance: { ...DEFAULT_CONFIG.appearance, accent: '#fff' } })).rejects.toThrow('Config failed validation');
  });

  it('is idempotent for the same account and rejects cross-account reuse', async () => {
    await enqueueEvent(event('acct-a'));
    await enqueueEvent(event('acct-a'));
    expect(db.exclusiveTransactionCalls).toBe(2);
    expect(db.regularTransactionCalls).toBe(0);
    expect(await countActivity('acct-a')).toBe(1);
    expect(await countPendingEvents('acct-a')).toBe(1);
    await expect(enqueueEvent(event('acct-b'))).rejects.toThrow('another account');
    expect(await countActivity('acct-b')).toBe(0);
    await enqueueEvent(event('acct-b', 'evt-b'));
    expect(await countActivity('acct-b')).toBe(1);
    await clearAccountData('acct-b');
    expect(db.exclusiveTransactionCalls).toBe(5);
    expect(db.regularTransactionCalls).toBe(0);
  });
});
