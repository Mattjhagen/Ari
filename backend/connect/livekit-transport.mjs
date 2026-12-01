import { createHash } from 'node:crypto';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { TrackSource } from '@livekit/protocol';

const safeClient = value => typeof value === 'string' && /^[A-Za-z0-9._:-]{8,80}$/.test(value);

/** Server-side LiveKit adapter. It performs no network calls until a method is invoked. */
export function createLiveKitTransport(config, { roomServiceFactory = (url, key, secret) => new RoomServiceClient(url, key, secret) } = {}) {
  const settings = config?.livekit ?? {};
  const enabled = settings.enabled === true && Boolean(settings.url && settings.apiKey && settings.apiSecret);
  const service = enabled ? roomServiceFactory(settings.url.replace(/^wss:/, 'https:').replace(/^ws:/, 'http:'), settings.apiKey, settings.apiSecret) : null;

  function identity(accountId, clientId) {
    if (!safeClient(clientId)) throw Object.assign(new Error('Connect client identifier is invalid.'), { status: 400 });
    return `ari-${createHash('sha256').update(accountId).digest('hex').slice(0, 16)}-${createHash('sha256').update(clientId).digest('hex').slice(0, 24)}`;
  }
  function requireEnabled() {
    if (!enabled) throw Object.assign(new Error('Ari Connect audio transport is not enabled.'), { status: 503, code: 'connect_transport_unavailable' });
  }

  return {
    enabled,
    issueRoomToken({ accountId, clientId, destination }) {
      requireEnabled();
      const participantIdentity = identity(accountId, clientId);
      const token = new AccessToken(settings.apiKey, settings.apiSecret, { identity: participantIdentity, name: 'Ari representative', ttl: '15m' });
      token.addGrant({ roomJoin: true, room: destination.room, canPublish: false, canPublishSources: [], canSubscribe: true, canPublishData: false });
      return token.toJwt().then(jwt => ({ url: settings.url, token: jwt, identity: participantIdentity, expiresInSeconds: 900 }));
    },
    async setMicrophonePermission({ accountId, clientId, destination, enabled: publish }) {
      requireEnabled();
      const participantIdentity = identity(accountId, clientId);
      // updateParticipant requires the participant to have joined and atomically
      // replaces its permissions. A failure prevents floor acquisition.
      await service.updateParticipant(destination.room, participantIdentity, {
        permission: { canPublish: publish === true, canSubscribe: true, canPublishData: false, canPublishSources: publish ? [TrackSource.MICROPHONE] : [] },
      });
    },
    async participantCount(room) {
      requireEnabled();
      return (await service.listParticipants(room)).length;
    },
  };
}
