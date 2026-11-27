import { DEFAULT_CONFIG, isValidConfig } from '@/config/defaults';

describe('Field configuration', () => {
  it('accepts the bundled safe defaults', () => expect(isValidConfig(DEFAULT_CONFIG)).toBe(true));
  it('rejects config that changes the visual contract', () => expect(isValidConfig({ ...DEFAULT_CONFIG, appearance: { ...DEFAULT_CONFIG.appearance, theme: 'light' } })).toBe(false));
});
