import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createUsageLedger } from '../usage/ledger.mjs';

async function fixture(fn) {
  const directory = await mkdtemp(join(tmpdir(), 'ari-usage-ledger-'));
  const settings = { directory, maxUsdMicros: 5_000_000, accountDailyUsdMicros: 2_000_000, accountMonthlyUsdMicros: 4_000_000, organizationDailyUsdMicros: 3_000_000, organizationMonthlyUsdMicros: 4_000_000 };
  try { await fn(settings); } finally { await rm(directory, { recursive: true, force: true }); }
}

test('usage reservation is persistent, idempotent and survives a new ledger instance', async () => fixture(async settings => {
  const first = createUsageLedger(settings);
  const args = { requestId: 'req-1', accountId: 'rep-1', organizationId: 'org-1', provider: 'groq', model: 'model-a', maxCostUsdMicros: 1_000_000 };
  assert.equal((await first.reserve(args)).duplicate, false);
  const duplicate = await first.reserve(args);
  assert.equal(duplicate.duplicate, true);
  assert.equal(duplicate.mustNotSend, true);
  const restarted = createUsageLedger(settings);
  const snapshot = await restarted.snapshot();
  assert.equal(snapshot.entries.length, 1);
  assert.equal(snapshot.entries[0].status, 'reserved');
}));

test('concurrent reservations cannot exceed account or organization period caps', async () => fixture(async settings => {
  const ledgers = [createUsageLedger(settings), createUsageLedger(settings)];
  const results = await Promise.allSettled([1, 2, 3].map(i => ledgers[i % 2].reserve({ requestId: `req-${i}`, accountId: 'rep-1', organizationId: 'org-1', provider: 'groq', model: 'm', maxCostUsdMicros: 1_000_000 })));
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 2);
  assert.equal(results.filter(result => result.status === 'rejected' && result.reason.code === 'usage_budget_exhausted').length, 1);
}));

test('one cumulative hard budget spans accounts, organizations, Groq transcription, reasoning and retries', async () => fixture(async settings => {
  settings.maxUsdMicros = 5_000_000;
  settings.accountDailyUsdMicros = 5_000_000;
  settings.accountMonthlyUsdMicros = 5_000_000;
  settings.organizationDailyUsdMicros = 5_000_000;
  settings.organizationMonthlyUsdMicros = 5_000_000;
  const ledgers = [createUsageLedger(settings), createUsageLedger(settings)];
  const requests = [
    { requestId: 'global-stt', accountId: 'rep-a', organizationId: 'org-a', provider: 'groq', model: 'whisper-large-v3-turbo', maxCostUsdMicros: 2_000_000 },
    { requestId: 'global-reasoning', accountId: 'rep-b', organizationId: 'org-b', provider: 'groq', model: 'openai/gpt-oss-20b', maxCostUsdMicros: 2_000_000 },
    { requestId: 'global-retry', accountId: 'rep-c', organizationId: 'org-c', provider: 'groq', model: 'openai/gpt-oss-20b', maxCostUsdMicros: 2_000_000 },
  ];
  const results = await Promise.allSettled(requests.map((request, index) => ledgers[index % ledgers.length].reserve(request)));
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 2);
  assert.equal(results.filter(result => result.status === 'rejected' && result.reason.code === 'usage_budget_exhausted').length, 1);
  const persisted = createUsageLedger(settings);
  const snapshot = await persisted.snapshot();
  assert.equal(snapshot.entries.reduce((sum, entry) => sum + entry.reservedUsdMicros, 0), 4_000_000);
  await assert.rejects(() => persisted.reserve({ ...requests[2], requestId: 'global-retry-attempt-2' }), error => error.code === 'usage_budget_exhausted');
}));

test('Groq model free-tier token reservations are atomic and persistent across ledger instances', async () => fixture(async settings => {
  const first = createUsageLedger(settings); const second = createUsageLedger(settings);
  await first.reserve({ requestId: 'gpt-1', accountId: 'rep-1', provider: 'groq', model: 'openai/gpt-oss-20b', maxCostUsdMicros: 1000, rateUnits: { tokens: 5000 } });
  await assert.rejects(() => second.reserve({ requestId: 'gpt-2', accountId: 'rep-2', provider: 'groq', model: 'openai/gpt-oss-20b', maxCostUsdMicros: 1000, rateUnits: { tokens: 3001 } }), error => error.code === 'provider_rate_budget_exhausted' && error.window === 'tokens_minute');
  const afterRestart = createUsageLedger(settings);
  assert.equal((await afterRestart.snapshot()).entries[0].rateUnits.tokens, 5000);
}));

test('Groq Whisper quota reservations enforce persistent hourly audio limits and classify the reset window', async () => fixture(async settings => {
  const ledger = createUsageLedger(settings);
  await ledger.reserve({ requestId: 'whisper-hour-full', accountId: 'rep-1', provider: 'groq', model: 'whisper-large-v3-turbo', maxCostUsdMicros: 1000, rateUnits: { audio_seconds: 7200 } });
  await assert.rejects(
    () => ledger.reserve({ requestId: 'whisper-hour-next', accountId: 'rep-1', provider: 'groq', model: 'whisper-large-v3-turbo', maxCostUsdMicros: 1000, rateUnits: { audio_seconds: 1 } }),
    error => error.code === 'provider_rate_budget_exhausted' && error.status === 429 && error.window === 'audio_hour' && error.retryAfterMs === 3_600_000,
  );
  await assert.rejects(
    () => ledger.reserve({ requestId: 'whisper-one-too-long', accountId: 'rep-1', provider: 'groq', model: 'whisper-large-v3-turbo', maxCostUsdMicros: 1000, rateUnits: { audio_seconds: 7201 } }),
    error => error.code === 'provider_request_exceeds_rate_window' && error.status === 413,
  );
}));

test('ambiguous provider failure retains reservation and duplicate settlement is safe', async () => fixture(async settings => {
  const ledger = createUsageLedger(settings);
  await ledger.reserve({ requestId: 'ambiguous-1', accountId: 'rep-1', organizationId: 'org-1', provider: 'groq', model: 'm', maxCostUsdMicros: 500_000 });
  assert.equal((await ledger.settle('ambiguous-1', { outcome: 'ambiguous' })).status, 'ambiguous');
  assert.equal((await ledger.settle('ambiguous-1', { outcome: 'failed', actualCostUsdMicros: 0 })).duplicate, true);
  assert.equal((await ledger.snapshot()).entries[0].reservedUsdMicros, 500_000);
}));

test('provider-reported overrun is persisted at actual amount and blocks later reservations', async () => fixture(async settings => {
  const ledger = createUsageLedger(settings);
  await ledger.reserve({ requestId: 'overrun-1', accountId: 'rep-1', organizationId: 'org-1', provider: 'groq', model: 'm', maxCostUsdMicros: 1_000_000 });
  const settled = await ledger.settle('overrun-1', { outcome: 'success', actualCostUsdMicros: 2_500_000 });
  assert.equal(settled.reservedUsdMicros, 2_500_000);
  await assert.rejects(() => ledger.reserve({ requestId: 'later-1', accountId: 'rep-1', organizationId: 'org-1', provider: 'groq', model: 'm', maxCostUsdMicros: 1_000_000 }), error => error.code === 'usage_budget_exhausted');
}));

test('idempotency conflict and unpriced zero-cost requests fail closed', async () => fixture(async settings => {
  const ledger = createUsageLedger(settings);
  const base = { requestId: 'req-conflict', accountId: 'rep-1', provider: 'groq', model: 'm', maxCostUsdMicros: 10 };
  await ledger.reserve(base);
  await assert.rejects(() => ledger.reserve({ ...base, model: 'other' }), /conflicts/);
  await assert.rejects(() => ledger.reserve({ ...base, requestId: 'req-zero', maxCostUsdMicros: 0 }), /invalid/);
}));
