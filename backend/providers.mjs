import { loadBackendConfig } from './config.mjs';
import { createR2Storage } from './storage/r2.mjs';
import { AccessToken } from 'livekit-server-sdk';
import { listAriVoices } from './voice-registry.mjs';

export async function createProviders(config) {
  config ??= await loadBackendConfig();
  const storage = createR2Storage(config);
  return {
    storage,
    async listAriVoices() { return listAriVoices(config.elevenLabs.apiKey); },
    async synthesize(text, voiceId = config.elevenLabs.defaultVoiceId) {
      if (!text.trim() || text.length > 5000) throw new Error('Speech text is empty or exceeds the safety limit.');
      const allowed = ['CUvmi6RSy4BQr6vnMyEw', 'PStJ2DzQnh8zxG5PDf1s', '19STyYD15bswVz51nqLf', 'SAz9YHcvj6GT2YYXdXww', 'eVbXsk380msCd98VvvmQ'];
      if (!allowed.includes(voiceId)) throw new Error('Voice is not in the Ari approved voice registry.');
      const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, { method: 'POST', headers: { 'xi-api-key': config.elevenLabs.apiKey, 'content-type': 'application/json', accept: 'audio/mpeg' }, body: JSON.stringify({ text, model_id: config.elevenLabs.modelId, voice_settings: { stability: 0.55, similarity_boost: 0.75 } }) });
      if (!response.ok) throw new Error(`ElevenLabs request failed (${response.status}).`);
      return new Uint8Array(await response.arrayBuffer());
    },
    async previewVoice(voiceId) {
      const cacheKey = `voice-previews/${voiceId}-ari-preview.mp3`;
      try { await this.storage.verify(cacheKey, 'preview-cache-hit'); } catch { /* object absence is expected; cache is opportunistic */ }
      const audio = await this.synthesize('Hello, I am Ari. I’m here to help you prepare, reflect, and follow through.', voiceId);
      const stored = await this.storage.put(cacheKey, audio, { kind: 'voice-preview', voiceId });
      return { url: await this.storage.signedReadUrl(cacheKey, 180), checksum: stored.checksum, expiresInSeconds: 180 };
    },
    async liveKitToken({ identity, organizationId, districtId, teamId, publish }) {
      if (!identity || !organizationId || !districtId || !teamId) throw new Error('A complete authorized team scope is required.');
      const room = `org:${organizationId}:district:${districtId}:team:${teamId}`;
      const token = new AccessToken(config.livekit.apiKey, config.livekit.apiSecret, { identity, ttl: '5m' });
      token.addGrant({ roomJoin: true, room, canPublish: publish === true, canSubscribe: true, canPublishData: true });
      return token.toJwt();
    },
  };
}
