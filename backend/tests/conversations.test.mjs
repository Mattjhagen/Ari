import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createConversationService } from '../conversations/service.mjs';
import { createAriApi } from '../server.mjs';
import { issueMobileToken } from '../auth.mjs';

const secret = 'unit-test-private-conversation-key-material-0123456789';

test('private conversation is encrypted at rest, persistent, and account isolated', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-private-conversations-'));
  const provider = { async reply(messages) { return { text: `Answer to: ${messages.at(-1).content}`, provenance: { provider: 'unit-test', model: 'fixture' } }; } };
  try {
    const service = createConversationService({ directory, tokenSecret: secret, reasoningProvider: provider });
    const created = await service.create('account-a');
    const sent = await service.send('account-a', created.id, 'Help me plan a callback.', 'request-00000001');
    assert.equal(sent.messages.at(-1).content, 'Answer to: Help me plan a callback.');
    assert.equal(sent.messages.at(-1).provenance.provider, 'unit-test');
    assert.equal((await service.get('account-b', created.id)), null);
    const files = await readdir(directory);
    const encrypted = await readFile(join(directory, files[0]), 'utf8');
    assert.equal(encrypted.includes('Help me plan a callback.'), false);
    const restarted = createConversationService({ directory, tokenSecret: secret, reasoningProvider: provider });
    const listed = await restarted.list('account-a');
    assert.equal(listed.length, 1);
    assert.equal(listed[0].title, 'Help me plan a callback.');
    const restored = await restarted.get('account-a', created.id);
    assert.equal(restored.messages.length, 2);
    assert.equal((await restarted.list('account-b')).length, 0);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('empty composer records stay out of history and appear after the first meaningful turn', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-private-empty-'));
  try {
    const service = createConversationService({ directory, tokenSecret: secret, reasoningProvider: { async reply() { return { text: 'A useful answer.' }; } } });
    const empty = await service.create('account-a');
    assert.equal((await service.list('account-a')).length, 0);
    const complete = await service.send('account-a', empty.id, 'Help me prepare for a pricing question.', 'request-empty-first');
    assert.equal((await service.list('account-a')).length, 1);
    const reopened = await service.get('account-a', complete.id);
    assert.deepEqual(reopened.messages.map(message => message.role), ['user', 'assistant']);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('provider failure is persisted without a fabricated response and retry preserves the user turn', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-private-retry-'));
  let calls = 0;
  const provider = { async reply() { calls += 1; if (calls === 1) throw new Error('model unavailable'); return { text: 'A real provider response.', provenance: { provider: 'test' } }; } };
  try {
    const service = createConversationService({ directory, tokenSecret: secret, reasoningProvider: provider });
    const conversation = await service.create('account-a');
    await assert.rejects(() => service.send('account-a', conversation.id, 'What should I prepare?', 'request-00000002'), /model unavailable/);
    const failed = await service.get('account-a', conversation.id);
    assert.equal(failed.generationState, 'retryable');
    assert.equal(failed.messages.length, 1);
    assert.equal(failed.messages[0].state, 'retryable');
    const retried = await service.send('account-a', conversation.id, '', 'retry-0000000001', { retry: true });
    assert.equal(retried.messages.filter(message => message.role === 'user').length, 1);
    assert.equal(retried.messages.at(-1).content, 'A real provider response.');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('authenticated conversation API persists turns and rejects cross-account access', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-private-api-'));
  const reasoningProvider = { async reply(messages) { return { text: `Received ${messages.at(-1).content}`, provenance: { provider: 'fixture', model: 'test' } }; } };
  const conversations = createConversationService({ directory, tokenSecret: secret, reasoningProvider });
  const api = createAriApi({ config: { apiTokenSecret: secret, jobDirectory: directory, apiRequestsPerMinute: 100 }, providers: { storage: {} }, conversations });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${api.address().port}`;
  const auth = account => ({ authorization: `Bearer ${issueMobileToken(account, secret)}` });
  try {
    const createdResponse = await fetch(`${base}/v1/conversations`, { method: 'POST', headers: { ...auth('account-a') } });
    assert.equal(createdResponse.status, 201);
    const { conversation } = await createdResponse.json();
    const turn = await fetch(`${base}/v1/conversations/${conversation.id}/messages`, { method: 'POST', headers: { ...auth('account-a'), 'content-type': 'application/json' }, body: JSON.stringify({ text: 'How can I make a callback plan?', idempotencyKey: 'request-00000003' }) });
    assert.equal(turn.status, 200);
    assert.equal((await turn.json()).conversation.messages.at(-1).content, 'Received How can I make a callback plan?');
    assert.equal((await fetch(`${base}/v1/conversations/${conversation.id}`, { headers: auth('account-b') })).status, 404);
    assert.equal((await fetch(`${base}/v1/conversations`, { headers: { authorization: `Bearer ${issueMobileToken('account-a', secret, 3600, Math.floor(Date.now() / 1000), ['recordings:synthetic'])}` } })).status, 200);
  } finally {
    await new Promise(resolve => api.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});
