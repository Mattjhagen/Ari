import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createUsageLedger } from '../usage/ledger.mjs';
import { budgetGuard } from '../usage/provider-guard.mjs';

const authorized = { cloudProviderCallsEnabled: true, authorizedCloudProviders: new Set(['groq']), analysisProvider: 'groq', chatProvider: 'groq', transcriptionProvider: 'groq', groq: { apiKey: 'configured-only', reasoningModel: 'openai/gpt-oss-20b', model: 'whisper-large-v3-turbo' } };
const settings = directory => ({ directory, maxUsdMicros: 5_000_000, accountDailyUsdMicros: 2_000_000, accountMonthlyUsdMicros: 4_000_000, organizationDailyUsdMicros: 3_000_000, organizationMonthlyUsdMicros: 4_000_000 });

test('provider execution refuses absent and duplicate reservations and settles usage', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-guard-'));
  try {
    const ledger = createUsageLedger(settings(directory)); let sends = 0;
    const adapter = budgetGuard({ selectedModel: 'openai/gpt-oss-20b', outputTokens: 128, async reply(_messages) { sends += 1; return { text: 'A concise response.', provenance: { usage: { inputTokens: 30, outputTokens: 12 } } }; } }, { provider: 'groq', config: authorized, ledger, hardBudgetUsdMicros: settings(directory).maxUsdMicros });
    await assert.rejects(() => adapter.reply([{ role: 'user', content: 'test' }]), error => error.code === 'usage_context_required');
    const args = [{ role: 'user', content: 'synthetic test' }, { usageContext: { requestId: 'private-conv-1', accountId: 'synthetic-rep' } }];
    const result = await adapter.reply(...args);
    assert.equal(result.text, 'A concise response.'); assert.equal(sends, 1);
    await assert.rejects(() => adapter.reply(...args), error => error.code === 'usage_duplicate_refused');
    assert.equal(sends, 1);
    const entry = (await ledger.snapshot()).entries[0];
    assert.equal(entry.status, 'settled'); assert.equal(entry.actualUsdMicros > 0, true);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('provider cannot execute if the conservative reservation exceeds the hard budget', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-guard-cap-'));
  try {
    const ledger = createUsageLedger({ ...settings(directory), maxUsdMicros: 100, accountDailyUsdMicros: 100, accountMonthlyUsdMicros: 100, organizationDailyUsdMicros: 100, organizationMonthlyUsdMicros: 100 });
    let sends = 0;
    const adapter = budgetGuard({ selectedModel: 'openai/gpt-oss-20b', outputTokens: 1200, async reply() { sends += 1; } }, { provider: 'groq', config: authorized, ledger, hardBudgetUsdMicros: 100 });
    await assert.rejects(() => adapter.reply([{ role: 'user', content: 'synthetic test' }], { usageContext: { requestId: 'too-expensive', accountId: 'synthetic-rep' } }), error => error.code === 'usage_budget_exhausted');
    assert.equal(sends, 0); assert.equal((await ledger.snapshot()).entries.length, 0);
  } finally { await rm(directory, { recursive: true, force: true }); }
});
