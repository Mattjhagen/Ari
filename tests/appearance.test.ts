import { parseAppearancePreferences } from '@/preferences/AppearanceContext';

describe('appearance preference validation', () => {
  it('accepts the complete stored shape', () => {
    expect(parseAppearancePreferences(JSON.stringify({ ambientParticles: false, motionReactive: true, reducedMotion: false, haptics: false, particleIntensity: 'high' }))).toMatchObject({ ambientParticles: false, particleIntensity: 'high' });
  });

  it('rejects malformed or out-of-range storage to safe defaults', () => {
    expect(parseAppearancePreferences('{"particleIntensity":"extreme"}')).toMatchObject({ ambientParticles: true, motionReactive: true, particleIntensity: 'medium' });
    expect(parseAppearancePreferences('not-json')).toMatchObject({ ambientParticles: true, particleIntensity: 'medium' });
  });
});
