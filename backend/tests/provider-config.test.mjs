import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadBackendConfig } from '../config.mjs';

const base = `R2_ENDPOINT=https://storage.invalid\nR2_ACCESS_KEY_ID=development-placeholder\nR2_SECRET_ACCESS_KEY=development-placeholder\nELEVENLABS_API_KEY=development-placeholder\nLIVEKIT_URL=wss://media.invalid\nLIVEKIT_API_KEY=development-placeholder\nLIVEKIT_API_SECRET=development-placeholder\nARI_JOB_DIRECTORY=/tmp/ari-provider-config-test-jobs\n`;

async function withConfig(text, operation) {
  const directory = await mkdtemp(join(tmpdir(), 'ari-provider-config-'));
  const path = join(directory, 'backend.env');
  try { await writeFile(path, text, { mode: 0o600 }); return await operation(path); }
  finally { await rm(directory, { recursive: true, force: true }); }
}

test('runtime rejects local inference providers and always defaults to cloud transcription', async () => {
  await withConfig(`${base}TRANSCRIPTION_PROVIDER=local-whisper\n`, async path => {
    await assert.rejects(() => loadBackendConfig(path, {}), /Runtime AI inference must use an enabled cloud adapter/);
  });
  await withConfig(`${base}ARI_DEMO_MODE=false\nANALYSIS_PROVIDER=ollama\n`, async path => {
    await assert.rejects(() => loadBackendConfig(path, {}), /Unsupported backend provider selection/);
  });
  await withConfig(`${base}ARI_WHISPER_MODEL_PATH=/ignored/test/path\n`, async path => {
    const config = await loadBackendConfig(path, {});
    assert.equal(config.transcriptionProvider, 'gemini');
  });
});

test('cloud provider configuration needs explicit model and server credential', async () => {
  await withConfig(`${base}ANALYSIS_PROVIDER=openai\n`, async path => {
    await assert.rejects(() => loadBackendConfig(path, {}), /requires a backend API key and an explicitly configured model/);
  });
});

test('Connect memberships are server-validated and expose only configured destinations to account scope', async () => {
  await withConfig(`${base}ARI_CONNECT_MEMBERSHIPS_JSON={"account-a":[{"id":"team-a","label":"Synthetic team","kind":"team","room":"org-demo-team"}]}
`, async path => {
    const config = await loadBackendConfig(path, {});
    assert.equal(config.connectMembershipsByAccount['account-a'][0].room, 'org-demo-team');
    assert.equal(config.connectMembershipsByAccount['account-b'], undefined);
  });
  await withConfig(`${base}ARI_CONNECT_MEMBERSHIPS_JSON={"account-a":[{"id":"team-a","label":"Team","kind":"team","room":"org-demo-team","organizationId":"attacker-supplied"}]}
`, async path => {
    await assert.rejects(() => loadBackendConfig(path, {}), /Connect membership entry is invalid/);
  });
});
