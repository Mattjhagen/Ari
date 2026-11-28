import { curatedAriVoices, defaultVoicePreference, validateVoicePreference } from '@/onboarding/voicePreferences';

describe('Ari voice preferences', () => {
  it('keeps Sia as the production default and River as a verified development option', () => {
    expect(defaultVoicePreference.voiceId).toBe('CUvmi6RSy4BQr6vnMyEw');
    expect(curatedAriVoices.find(voice => voice.name === 'River')?.developmentAvailable).toBe(true);
  });
  it('bounds speed and voice selection to the curated catalog', () => {
    expect(validateVoicePreference({ voiceId: 'SAz9YHcvj6GT2YYXdXww', speed: 1.2 })).toEqual({ voiceId: 'SAz9YHcvj6GT2YYXdXww', speed: 1.2 });
    expect(validateVoicePreference({ voiceId: 'arbitrary', speed: 3 })).toEqual(defaultVoicePreference);
  });
});
