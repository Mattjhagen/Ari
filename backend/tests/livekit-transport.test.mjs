import test from 'node:test';
import assert from 'node:assert/strict';
import { createLiveKitTransport } from '../connect/livekit-transport.mjs';

test('LiveKit transport stays unavailable while operator gate is closed and performs no calls', async () => {
  let constructed = false;
  const transport = createLiveKitTransport({ livekit: { enabled: false, url: 'wss://example.invalid', apiKey: 'test-key', apiSecret: 'test-secret' } }, { roomServiceFactory: () => { constructed = true; } });
  assert.equal(transport.enabled, false);
  assert.throws(() => transport.issueRoomToken({ accountId: 'account', clientId: 'device-12345678', destination: { room: 'private-room' } }), error => error.status === 503);
  assert.equal(constructed, false);
});

test('LiveKit permission changes restrict publishing to an authorized microphone participant', async () => {
  const calls = [];
  const transport = createLiveKitTransport({ livekit: { enabled: true, url: 'wss://rtc.example.invalid', apiKey: 'test-key', apiSecret: 'test-secret' } }, { roomServiceFactory: (...args) => { calls.push(['factory', args[0]]); return { updateParticipant: async (...values) => calls.push(['permission', ...values]) }; } });
  assert.equal(transport.enabled, true);
  await transport.setMicrophonePermission({ accountId: 'account-a', clientId: 'device-12345678', destination: { room: 'authorized-room' }, enabled: true });
  const permission = calls.find(call => call[0] === 'permission')[3].permission;
  assert.equal(permission.canPublish, true);
  assert.deepEqual(permission.canPublishSources, [2]);
  assert.equal(permission.canPublishData, false);
  await transport.setMicrophonePermission({ accountId: 'account-a', clientId: 'device-12345678', destination: { room: 'authorized-room' }, enabled: false });
  assert.equal(calls.filter(call => call[0] === 'permission')[1][3].permission.canPublish, false);
});

test('LiveKit receive token is room-scoped, short-lived and starts without publisher permission', async () => {
  const transport = createLiveKitTransport({ livekit: { enabled: true, url: 'wss://rtc.example.invalid', apiKey: 'test-key', apiSecret: 'test-secret' } }, { roomServiceFactory: () => ({}) });
  const result = await transport.issueRoomToken({ accountId: 'account-a', clientId: 'device-12345678', destination: { room: 'authorized-room' } });
  const payload = JSON.parse(Buffer.from(result.token.split('.')[1], 'base64url').toString());
  assert.equal(payload.video.room, 'authorized-room');
  assert.equal(payload.video.canPublish, false);
  assert.equal(payload.video.canSubscribe, true);
  assert.equal(result.expiresInSeconds, 900);
  assert.match(result.identity, /^ari-[a-f0-9]{16}-[a-f0-9]{24}$/);
  assert.equal(JSON.stringify(result).includes('test-secret'), false);
});
