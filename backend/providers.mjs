import { loadBackendConfig } from './config.mjs';
import { createR2Storage } from './storage/r2.mjs';
import { AccessToken } from 'livekit-server-sdk';
import { listAriVoices } from './voice-registry.mjs';

export async function createProviders(config) {
  config ??= await loadBackendConfig();
  const storage = createR2Storage(config);
  return {
    storage,
    async listAriVoices() { return listAriVoices(config.availableVoiceIds); },
    async synthesize(text, voiceId = config.elevenLabs.defaultVoiceId, options = {}) {
      if (!text.trim() || text.length > 5000) throw new Error('Speech text is empty or exceeds the safety limit.');
      const allowed = ['CUvmi6RSy4BQr6vnMyEw', 'PStJ2DzQnh8zxG5PDf1s', '19STyYD15bswVz51nqLf', 'SAz9YHcvj6GT2YYXdXww', 'eVbXsk380msCd98VvvmQ'];
      if (!allowed.includes(voiceId)) throw new Error('Voice is not in the Ari approved voice registry.');
      if (!config.availableVoiceIds.includes(voiceId)) throw new Error('Voice is not enabled by the Ari backend.');
      const speed = Math.max(0.7, Math.min(1.2, Number(options.speed) || 1));
      const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`, { method: 'POST', headers: { 'xi-api-key': config.elevenLabs.apiKey, 'content-type': 'application/json', accept: 'audio/mpeg' }, body: JSON.stringify({ text, model_id: config.elevenLabs.modelId, voice_settings: { stability: 0.55, similarity_boost: 0.75, speed } }) });
      if (!response.ok) { const error = new Error(`ElevenLabs request failed (${response.status}).`); error.status = response.status; throw error; }
      return new Uint8Array(await response.arrayBuffer());
    },
    async previewVoice(voiceId, speed = 1) {
      if (!config.availableVoiceIds.includes(voiceId)) throw new Error('Voice is not enabled by the Ari backend.');
      const normalizedSpeed = Math.max(0.7, Math.min(1.2, Number(speed) || 1));
      const cacheKey = `voice-previews/${voiceId}-${normalizedSpeed.toFixed(1)}-ari-v1.mp3`;
      try {
        const existing = await this.storage.head(cacheKey);
        const checksum = existing.Metadata?.sha256;
        if (checksum) {
          await this.storage.verify(cacheKey, checksum);
          return { url: await this.storage.signedReadUrl(cacheKey, 180), checksum, expiresInSeconds: 180, cached: true };
        }
      } catch { /* missing or invalid cache entries are regenerated below */ }
      const audio = await this.synthesize('Hello, I am Ari. I’m here to help you prepare, reflect, and follow through.', voiceId, { speed: normalizedSpeed });
      const stored = await this.storage.put(cacheKey, audio, { kind: 'voice-preview', voiceId, speed: String(normalizedSpeed) });
      await this.storage.verify(cacheKey, stored.checksum);
      return { url: await this.storage.signedReadUrl(cacheKey, 180), checksum: stored.checksum, expiresInSeconds: 180, cached: false };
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
