import { parseAppearancePreferences } from '@/preferences/AppearanceContext';
import { resolveAppearance, themes } from '@/theme/colors';
import { contrastRatio } from '@/theme/accessibility';

describe('appearance preference validation', () => {
  it('accepts the complete stored shape', () => {
    expect(parseAppearancePreferences(JSON.stringify({ ambientParticles: false, motionReactive: true, reducedMotion: false, haptics: false, particleIntensity: 'high' }))).toMatchObject({ ambientParticles: false, particleIntensity: 'high' });
  });

  it('rejects malformed or out-of-range storage to safe defaults', () => {
    expect(parseAppearancePreferences('{"particleIntensity":"extreme"}')).toMatchObject({ ambientParticles: true, motionReactive: true, particleIntensity: 'medium' });
    expect(parseAppearancePreferences('not-json')).toMatchObject({ ambientParticles: true, particleIntensity: 'medium' });
  });

  it('defaults new installations to System and follows live OS mode resolution', () => {
    expect(parseAppearancePreferences(null).themeMode).toBe('system');
    expect(resolveAppearance('system', 'light')).toBe('light');
    expect(resolveAppearance('system', 'dark')).toBe('dark');
    expect(resolveAppearance('light', 'dark')).toBe('light');
    expect(resolveAppearance('dark', 'light')).toBe('dark');
  });

  it('persists supported theme modes and safely falls back from invalid values', () => {
    const base = { ambientParticles: true, motionReactive: true, reducedMotion: false, haptics: true, particleIntensity: 'medium' };
    expect(parseAppearancePreferences(JSON.stringify({ ...base, themeMode: 'light' })).themeMode).toBe('light');
    expect(parseAppearancePreferences(JSON.stringify({ ...base, themeMode: 'neon' })).themeMode).toBe('system');
    expect(parseAppearancePreferences(JSON.stringify({ ...base, workspacePractice: 'clinic' })).workspacePractice).toBe('clinic');
    expect(parseAppearancePreferences(JSON.stringify({ ...base, workspacePractice: 'hospital' })).workspacePractice).toBe('field-sales');
  });

  it('keeps semantic text and button colors above WCAG AA contrast', () => {
    for (const palette of Object.values(themes)) {
      expect(contrastRatio(palette.text, palette.background)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.text, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.textSecondary, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.goldStrong, palette.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(palette.buttonText, palette.buttonBackground)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
