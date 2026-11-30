import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFloorControl } from '../connect/floor-control.mjs';
import { createAriApi } from '../server.mjs';
import { issueMobileToken } from '../auth.mjs';

const secret = 'synthetic-connect-test-secret-with-enough-length';

test('Connect floor is exclusive, expires, and only its owning member can release it', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-floor-'));
  let now = 1_000_000;
  const connect = createFloorControl({ directory, now: () => now, leaseMs: 2_000, memberships: {
    'account-a': [{ id: 'team-1', label: 'Synthetic team', kind: 'team', room: 'room-1' }],
    'account-b': [{ id: 'team-other-id', label: 'Synthetic team', kind: 'team', room: 'room-1' }],
  } });
  try {
    const [first, concurrent] = await Promise.all([
      connect.requestFloor('account-a', 'team-1', 'device-a'),
      connect.requestFloor('account-b', 'team-other-id', 'device-b'),
    ]);
    assert.equal([first, concurrent].filter(result => result.granted).length, 1);
    const winner = first.granted ? ['account-a', first] : ['account-b', concurrent];
    const loser = winner[0] === 'account-a' ? 'account-b' : 'account-a';
    const loserDestination = loser === 'account-a' ? 'team-1' : 'team-other-id';
    assert.equal((await connect.releaseFloor(loser, loserDestination, winner[1].leaseId)).released, false);
    assert.equal((await connect.status(loser, loserDestination)).state, 'busy');
    now += 2_001;
    assert.equal((await connect.status(loser, loserDestination)).state, 'available');
    assert.equal((await connect.requestFloor(loser, loserDestination, 'device-c')).granted, true);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('Connect floor rejects nonmembers and invalid client IDs', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-floor-'));
  const connect = createFloorControl({ directory, memberships: { 'account-a': [{ id: 'room', label: 'Room', kind: 'group', room: 'room-a' }] } });
  try {
    await assert.rejects(connect.status('account-b', 'room'), error => error.status === 403);
    await assert.rejects(connect.requestFloor('account-a', 'room', 'bad id'), error => error.status === 400);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('floor release uses shared room key and immediately clears busy status', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-floor-room-key-'));
  const connect = createFloorControl({ directory, memberships: { account: [{ id: 'channel-id', label: 'Channel', kind: 'team', room: 'livekit-room' }] } });
  try {
    const lease = await connect.requestFloor('account', 'channel-id', 'device-a');
    assert.equal(lease.granted, true);
    assert.equal((await connect.status('account', 'channel-id')).state, 'busy');
    assert.deepEqual(await connect.releaseFloor('account', 'channel-id', lease.leaseId), { released: true, state: 'available' });
    assert.equal((await connect.status('account', 'channel-id')).state, 'available');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('floor permission is revoked before release and failed authorization never grants floor', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-floor-transport-'));
  const calls = [];
  const connect = createFloorControl({ directory, memberships: { account: [{ id: 'channel-id', label: 'Channel', kind: 'team', room: 'livekit-room' }] }, authorizePublish: async value => calls.push(['grant', value.clientId]), revokePublish: async value => calls.push(['revoke', value.clientId]) });
  try {
    const lease = await connect.requestFloor('account', 'channel-id', 'device-a');
    assert.equal(lease.granted, true);
    await connect.releaseFloor('account', 'channel-id', lease.leaseId);
    assert.deepEqual(calls, [['grant', 'device-a'], ['revoke', 'device-a']]);
  } finally { await rm(directory, { recursive: true, force: true }); }

  const deniedDirectory = await mkdtemp(join(tmpdir(), 'ari-floor-denied-'));
  const denied = createFloorControl({ directory: deniedDirectory, memberships: { account: [{ id: 'channel-id', label: 'Channel', kind: 'team', room: 'livekit-room' }] }, authorizePublish: async () => { throw new Error('transport denied'); } });
  try {
    await assert.rejects(denied.requestFloor('account', 'channel-id', 'device-a'), /transport denied/);
    assert.equal((await denied.status('account', 'channel-id')).state, 'available');
  } finally { await rm(deniedDirectory, { recursive: true, force: true }); }
});

test('floor lease heartbeat only renews for its exact account, device and lease', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-floor-heartbeat-'));
  let now = 1_000_000;
  const connect = createFloorControl({ directory, now: () => now, leaseMs: 2_000, memberships: { account: [{ id: 'channel-id', label: 'Channel', kind: 'team', room: 'livekit-room' }] } });
  try {
    const lease = await connect.requestFloor('account', 'channel-id', 'device-a');
    now += 1_500;
    assert.equal((await connect.renewFloor('account', 'channel-id', 'device-b', lease.leaseId)).renewed, false);
    assert.equal((await connect.renewFloor('account', 'channel-id', 'device-a', lease.leaseId)).renewed, true);
    now += 1_500;
    assert.equal((await connect.status('account', 'channel-id')).state, 'busy');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('expired floor invokes transport revocation before another owner can acquire', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-floor-expiry-revoke-'));
  let now = 1_000_000;
  const revoked = [];
  const connect = createFloorControl({ directory, now: () => now, leaseMs: 1_000, memberships: { account: [{ id: 'channel', label: 'Channel', kind: 'team', room: 'shared-room' }] }, revokePublish: async value => revoked.push(value.clientId) });
  try {
    await connect.requestFloor('account', 'channel', 'device-first');
    now += 1_001;
    assert.equal(await connect.releaseExpired(), 1);
    assert.deepEqual(revoked, ['device-first']);
    assert.equal((await connect.requestFloor('account', 'channel', 'device-next')).granted, true);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('expired floor still revokes transport if membership is removed during a lease', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-floor-membership-removal-'));
  let now = 1_000_000;
  const memberships = { account: [{ id: 'channel', label: 'Channel', kind: 'team', room: 'shared-room' }] };
  const revoked = [];
  const connect = createFloorControl({ directory, now: () => now, leaseMs: 1_000, memberships, revokePublish: async ({ destination }) => revoked.push(destination.room) });
  try {
    await connect.requestFloor('account', 'channel', 'device-first');
    memberships.account = [];
    now += 1_001;
    assert.equal(await connect.releaseExpired(), 1);
    assert.deepEqual(revoked, ['shared-room']);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('failed transport revocation retains a busy lease until a retry revokes it', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-floor-revocation-retry-'));
  let now = 1_000_000;
  let revokeCalls = 0;
  const connect = createFloorControl({ directory, now: () => now, leaseMs: 1_000, memberships: { account: [{ id: 'channel', label: 'Channel', kind: 'team', room: 'shared-room' }] }, authorizePublish: async () => { now += 1_001; }, revokePublish: async () => { revokeCalls += 1; if (revokeCalls === 1) throw new Error('temporary transport outage'); } });
  try {
    await assert.rejects(connect.requestFloor('account', 'channel', 'device-first'), /reservation expired/);
    assert.equal((await connect.status('account', 'channel')).state, 'busy');
    now += 1_001;
    assert.equal(await connect.releaseExpired(), 1);
    assert.equal(revokeCalls, 2);
    assert.equal((await connect.status('account', 'channel')).state, 'available');
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('Connect API requires authenticated scoped membership and never claims voice transport', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'ari-floor-api-'));
  const connect = createFloorControl({ directory, memberships: { 'account-a': [{ id: 'room', label: 'Synthetic room', kind: 'group', room: 'room-a' }] } });
  const api = createAriApi({ config: { apiTokenSecret: secret, jobDirectory: directory, apiRequestsPerMinute: 50 }, providers: { storage: {} }, connect });
  await new Promise(resolve => api.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${api.address().port}`;
  try {
    assert.equal((await fetch(`${base}/v1/connect/destinations`)).status, 401);
    const readOnly = issueMobileToken('account-a', secret);
    assert.equal((await fetch(`${base}/v1/connect/floor/room/request`, { method: 'POST', headers: { authorization: `Bearer ${readOnly}`, 'content-type': 'application/json' }, body: JSON.stringify({ clientId: 'device-a' }) })).status, 403);
    const token = issueMobileToken('account-a', secret, 3600, Math.floor(Date.now() / 1000), ['connect:transmit']);
    const response = await fetch(`${base}/v1/connect/destinations`, { headers: { authorization: `Bearer ${token}` } });
    assert.deepEqual(await response.json(), { destinations: [{ id: 'room', label: 'Synthetic room', kind: 'group' }], transport: 'unavailable' });
    const request = await fetch(`${base}/v1/connect/floor/room/request`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify({ clientId: 'device-a' }) });
    assert.equal((await request.json()).granted, true);
  } finally {
    await new Promise(resolve => api.close(resolve));
    await rm(directory, { recursive: true, force: true });
  }
});
