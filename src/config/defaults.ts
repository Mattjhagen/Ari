import type { FieldConfig } from '@/domain/types';

export const DEFAULT_CONFIG: FieldConfig = {
  schemaVersion: 1,
  configVersion: 1,
  features: { recording: false, liveVoice: false, aiCoaching: false, backgroundLocation: false },
  sync: { foregroundRefreshSeconds: 60, batchSize: 50, retryBaseSeconds: 5, retryMaxSeconds: 300 },
  appearance: { theme: 'oled-dark', accent: '#D5AF34', navigation: 'floating-dock' },
};

export function isValidConfig(value: unknown): value is FieldConfig {
  if (!value || typeof value !== 'object') return false;
  const config = value as Partial<FieldConfig>;
  return config.schemaVersion === 1 && typeof config.configVersion === 'number'
    && config.appearance?.theme === 'oled-dark'
    && config.appearance?.accent === '#D5AF34'
    && typeof config.features?.recording === 'boolean'
    && typeof config.sync?.batchSize === 'number'
    && config.sync.batchSize > 0
    && typeof config.sync.foregroundRefreshSeconds === 'number'
    && config.sync.foregroundRefreshSeconds > 0
    && typeof config.sync.retryBaseSeconds === 'number'
    && typeof config.sync.retryMaxSeconds === 'number';
}
