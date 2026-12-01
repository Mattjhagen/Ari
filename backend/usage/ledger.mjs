import { chmodSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const safeId = value => typeof value === 'string' && /^[A-Za-z0-9._:-]{1,128}$/.test(value);

/** Transactional, restart-safe ledger. SQLite BEGIN IMMEDIATE serializes writers
 * across processes sharing this local database; network filesystems are unsupported. */
export function createUsageLedger({ directory, maxUsdMicros, accountDailyUsdMicros, accountMonthlyUsdMicros, organizationDailyUsdMicros, organizationMonthlyUsdMicros, now = () => Date.now() }) {
  if (typeof directory !== 'string' || !directory.startsWith('/') || !Number.isSafeInteger(maxUsdMicros) || maxUsdMicros <= 0) throw new Error('Usage ledger requires an absolute directory and positive hard budget.');
  const limits = { accountDailyUsdMicros, accountMonthlyUsdMicros, organizationDailyUsdMicros, organizationMonthlyUsdMicros };
  if (Object.values(limits).some(value => !Number.isSafeInteger(value) || value <= 0)) throw new Error('Usage ledger period limits must be positive integer microdollars.');
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  chmodSync(directory, 0o700);
  const file = join(directory, 'usage-ledger.sqlite');
  let db;
  const open = () => {
    if (!db) {
      db = new DatabaseSync(file, { timeout: 5000 });
      db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS usage_entries (request_id TEXT PRIMARY KEY, account_id TEXT NOT NULL, organization_id TEXT, provider TEXT NOT NULL, model TEXT NOT NULL, day TEXT NOT NULL, month TEXT NOT NULL, reserved_usd_micros INTEGER NOT NULL, actual_usd_micros INTEGER, status TEXT NOT NULL CHECK(status IN (\'reserved\',\'settled\',\'failed\',\'ambiguous\')), created_at TEXT NOT NULL, updated_at TEXT NOT NULL); CREATE INDEX IF NOT EXISTS usage_account_day ON usage_entries(account_id, day); CREATE INDEX IF NOT EXISTS usage_account_month ON usage_entries(account_id, month); CREATE INDEX IF NOT EXISTS usage_org_day ON usage_entries(organization_id, day); CREATE INDEX IF NOT EXISTS usage_org_month ON usage_entries(organization_id, month);');
      try { db.exec("ALTER TABLE usage_entries ADD COLUMN rate_units_json TEXT NOT NULL DEFAULT '{}'"); } catch (error) { if (!String(error.message).includes('duplicate column')) throw error; }
      chmodSync(file, 0o600);
    }
    return db;
  };
  const row = value => value && ({ requestId: value.request_id, accountId: value.account_id, organizationId: value.organization_id, provider: value.provider, model: value.model, day: value.day, month: value.month, reservedUsdMicros: value.reserved_usd_micros, actualUsdMicros: value.actual_usd_micros, status: value.status, rateUnits: JSON.parse(value.rate_units_json ?? '{}'), createdAt: value.created_at, updatedAt: value.updated_at });
  const transact = operation => {
    const connection = open();
    connection.exec('BEGIN IMMEDIATE');
    try { const result = operation(connection); connection.exec('COMMIT'); return result; }
    catch (error) { try { connection.exec('ROLLBACK'); } catch {} throw error; }
  };
  const amount = (connection, where, params = []) => Number(connection.prepare(`SELECT COALESCE(SUM(reserved_usd_micros),0) AS value FROM usage_entries WHERE ${where}`).get(...params).value);
  const check = (current, requested, limit) => { if (current + requested > limit) throw Object.assign(new Error('Provider request exceeds the remaining configured usage budget.'), { code: 'usage_budget_exhausted', limitUsdMicros: limit, reservedUsdMicros: current }); };
  return Object.freeze({
    async reserve({ requestId, accountId, organizationId = null, provider, model, maxCostUsdMicros, rateUnits = {} }) {
      if (!safeId(requestId) || !safeId(accountId) || (organizationId !== null && !safeId(organizationId)) || !safeId(provider) || typeof model !== 'string' || !model || model.length > 128 || !Number.isSafeInteger(maxCostUsdMicros) || maxCostUsdMicros <= 0 || maxCostUsdMicros > maxUsdMicros || !rateUnits || typeof rateUnits !== 'object' || Object.values(rateUnits).some(value => !Number.isSafeInteger(value) || value < 0)) throw new Error('Provider usage reservation is invalid or exceeds its hard cap.');
      return transact(connection => {
        const prior = row(connection.prepare('SELECT * FROM usage_entries WHERE request_id=?').get(requestId));
        if (prior) {
          if (prior.accountId !== accountId || prior.organizationId !== organizationId || prior.provider !== provider || prior.model !== model || prior.reservedUsdMicros !== maxCostUsdMicros) throw new Error('Usage idempotency key conflicts with an existing reservation.');
          return { ...prior, duplicate: true, mustNotSend: true };
        }
        const timestamp = now(); const date = new Date(timestamp); const day = date.toISOString().slice(0, 10); const month = day.slice(0, 7);
        check(amount(connection, 'account_id=? AND day=?', [accountId, day]), maxCostUsdMicros, accountDailyUsdMicros);
        check(amount(connection, 'account_id=? AND month=?', [accountId, month]), maxCostUsdMicros, accountMonthlyUsdMicros);
        if (organizationId) {
          check(amount(connection, 'organization_id=? AND day=?', [organizationId, day]), maxCostUsdMicros, organizationDailyUsdMicros);
          check(amount(connection, 'organization_id=? AND month=?', [organizationId, month]), maxCostUsdMicros, organizationMonthlyUsdMicros);
        }
        check(amount(connection, '1=1'), maxCostUsdMicros, maxUsdMicros);
        const storedRateUnits = { ...rateUnits };
        if (provider === 'groq' && (model.includes('gpt-oss-') || model.includes('whisper-large-v3'))) {
          const recent = connection.prepare("SELECT rate_units_json, created_at FROM usage_entries WHERE provider=? AND model=? AND status IN ('reserved','settled','ambiguous')").all(provider, model);
          const totals = { requests_minute: 0, requests_day: 0, tokens_minute: 0, tokens_day: 0, audio_hour: 0, audio_day: 0 };
          for (const previous of recent) {
            const age = timestamp - Date.parse(previous.created_at); const units = JSON.parse(previous.rate_units_json ?? '{}');
            if (age <= 60_000) { totals.requests_minute += units.request ?? 0; totals.tokens_minute += units.tokens ?? 0; }
            if (age <= 3_600_000) totals.audio_hour += units.audio_seconds ?? 0;
            if (age <= 86_400_000) { totals.requests_day += units.request ?? 0; totals.tokens_day += units.tokens ?? 0; totals.audio_day += units.audio_seconds ?? 0; }
          }
          storedRateUnits.request = 1;
          if (model.includes('gpt-oss-')) { storedRateUnits.tokens ??= 0; }
          else { storedRateUnits.audio_seconds ??= 0; }
          const caps = { requests_minute: model.includes('whisper-large-v3') ? 20 : 30, requests_day: 1000, tokens_minute: 8_000, tokens_day: 200_000, audio_hour: 7_200, audio_day: 28_800 };
          const additions = { requests_minute: 1, requests_day: 1, tokens_minute: storedRateUnits.tokens ?? 0, tokens_day: storedRateUnits.tokens ?? 0, audio_hour: storedRateUnits.audio_seconds ?? 0, audio_day: storedRateUnits.audio_seconds ?? 0 };
          for (const [key, add] of Object.entries(additions)) {
            if (add > caps[key]) throw Object.assign(new Error(`This single Groq request exceeds the free-tier ${key.replaceAll('_', ' ')} limit.`), { code: 'provider_request_exceeds_rate_window', status: 413, window: key, limit: caps[key] });
            if (totals[key] + add > caps[key]) {
              const retryAfterMs = key.endsWith('_minute') ? 60_000 : key.endsWith('_hour') ? 3_600_000 : 86_400_000;
              throw Object.assign(new Error(`Groq free-tier ${key.replaceAll('_', ' ')} reservation exceeds the remaining window.`), { code: 'provider_rate_budget_exhausted', status: 429, window: key, limit: caps[key], retryAfterMs });
            }
          }
        }
        const entry = { request_id: requestId, account_id: accountId, organization_id: organizationId, provider, model, day, month, reserved_usd_micros: maxCostUsdMicros, actual_usd_micros: null, status: 'reserved', rate_units_json: JSON.stringify(storedRateUnits), created_at: new Date(timestamp).toISOString(), updated_at: new Date(timestamp).toISOString() };
        connection.prepare('INSERT INTO usage_entries (request_id,account_id,organization_id,provider,model,day,month,reserved_usd_micros,actual_usd_micros,status,rate_units_json,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(...Object.values(entry));
        return { ...row(entry), duplicate: false };
      });
    },
    async settle(requestId, { actualCostUsdMicros = null, outcome = 'success' } = {}) {
      if (!safeId(requestId) || !['success', 'failed', 'ambiguous'].includes(outcome) || (actualCostUsdMicros !== null && (!Number.isSafeInteger(actualCostUsdMicros) || actualCostUsdMicros < 0))) throw new Error('Provider usage settlement is invalid.');
      return transact(connection => {
        const item = row(connection.prepare('SELECT * FROM usage_entries WHERE request_id=?').get(requestId));
        if (!item) throw new Error('Provider usage reservation was not found.');
        if (item.status !== 'reserved') return { ...item, duplicate: true };
        const ambiguous = outcome === 'ambiguous' || actualCostUsdMicros === null;
        const status = ambiguous ? 'ambiguous' : outcome === 'success' ? 'settled' : 'failed';
        const reserved = ambiguous ? item.reservedUsdMicros : outcome === 'failed' ? 0 : Math.max(item.reservedUsdMicros, actualCostUsdMicros);
        connection.prepare('UPDATE usage_entries SET actual_usd_micros=?, status=?, reserved_usd_micros=?, updated_at=? WHERE request_id=?').run(actualCostUsdMicros, status, reserved, new Date(now()).toISOString(), requestId);
        return { ...item, actualUsdMicros: actualCostUsdMicros, status, reservedUsdMicros: reserved, duplicate: false };
      });
    },
    async snapshot() { const connection = open(); return { entries: connection.prepare('SELECT * FROM usage_entries ORDER BY created_at').all().map(row), hardBudgetUsdMicros: maxUsdMicros }; },
    close() { if (db) { db.close(); db = undefined; } },
  });
}
