import * as SecureStore from 'expo-secure-store';

export const curatedAriVoices = [
  { id: 'CUvmi6RSy4BQr6vnMyEw', name: 'Sia', role: 'The Counselor & Friend', intendedDefault: true, developmentAvailable: false },
  { id: 'PStJ2DzQnh8zxG5PDf1s', name: 'Lyan', role: 'The Guide', intendedDefault: false, developmentAvailable: false },
  { id: '19STyYD15bswVz51nqLf', name: 'Samara X', role: 'The Advisor', intendedDefault: false, developmentAvailable: false },
  { id: 'SAz9YHcvj6GT2YYXdXww', name: 'River', role: 'The Optimist', intendedDefault: false, developmentAvailable: true },
  { id: 'eVbXsk380msCd98VvvmQ', name: 'Brady J', role: 'The Coach', intendedDefault: false, developmentAvailable: false },
] as const;
export type AriVoiceId = typeof curatedAriVoices[number]['id'];
const preferenceKey = (accountId: string) => `ari.voice.${Array.from(accountId, c => c.codePointAt(0)?.toString(16)).join('-')}`;
export type VoicePreference = { voiceId: AriVoiceId; speed: number };
export const defaultVoicePreference: VoicePreference = { voiceId: 'CUvmi6RSy4BQr6vnMyEw', speed: 1 };

export function validateVoicePreference(value: unknown): VoicePreference {
  if (!value || typeof value !== 'object') return defaultVoicePreference;
  const v = value as Partial<VoicePreference>;
  return curatedAriVoices.some(voice => voice.id === v.voiceId) && typeof v.speed === 'number' && v.speed >= 0.7 && v.speed <= 1.2
    ? { voiceId: v.voiceId!, speed: v.speed } : defaultVoicePreference;
}
export async function loadVoicePreference(accountId: string) {
  const raw = await SecureStore.getItemAsync(preferenceKey(accountId));
  if (!raw) return defaultVoicePreference;
  try { return validateVoicePreference(JSON.parse(raw)); } catch { return defaultVoicePreference; }
}
export async function saveVoicePreference(accountId: string, preference: VoicePreference) {
  const validated = validateVoicePreference(preference);
  await SecureStore.setItemAsync(preferenceKey(accountId), JSON.stringify(validated));
  return validated;
}
