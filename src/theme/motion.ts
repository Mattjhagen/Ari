export const motionConfig = {
  sensorIntervalMs: 80,
  smoothing: 0.12,
  maxParallax: 14,
  particleCount: 42,
  maxParticleCount: 64,
  orbParticleCount: 1200,
  maxOrbParticleCount: 1500,
  ambientCycleMs: 18000,
};

export type ParticleIntensity = 'low' | 'medium' | 'high';

export function orbParticleCountForIntensity(intensity: ParticleIntensity, width = 390, height = 844) {
  const target = intensity === 'low' ? 850 : intensity === 'high' ? motionConfig.maxOrbParticleCount : motionConfig.orbParticleCount;
  const areaScale = Math.max(0.72, Math.min(1, Math.sqrt((width * height) / (390 * 844))));
  return Math.max(700, Math.round(target * areaScale));
}

export function particleCountForIntensity(intensity: ParticleIntensity, width = 390, height = 844) {
  const multiplier = intensity === 'low' ? 0.62 : intensity === 'high' ? 1.45 : 1;
  const areaScale = Math.max(0.82, Math.min(1.18, Math.sqrt((width * height) / (390 * 844))));
  return Math.min(motionConfig.maxParticleCount, Math.max(18, Math.round(motionConfig.particleCount * multiplier * areaScale)));
}

export type IntelligenceMotionState = 'idle' | 'listening' | 'recording' | 'processing' | 'speaking' | 'paused' | 'error';

export function sessionMotion(state: IntelligenceMotionState, audioLevel = 0) {
  const level = Number.isFinite(audioLevel) ? Math.min(1, Math.max(0, audioLevel)) : 0;
  switch (state) {
    case 'listening':
    case 'recording':
      return { expansion: 0.06 + level * 0.08, glitter: 0.17 + level * 0.24, rotationMs: 19500 };
    case 'processing':
      return { expansion: 0.10, glitter: 0.27, rotationMs: 14500 };
    case 'speaking':
      return { expansion: 0.08 + level * 0.12, glitter: 0.25 + level * 0.32, rotationMs: 16500 };
    case 'paused':
    case 'error':
      return { expansion: 0, glitter: 0, rotationMs: 0 };
    default:
      return { expansion: 0, glitter: 0, rotationMs: 26000 };
  }
}

export function sessionGlitterPalette(state: IntelligenceMotionState): 'gold' | 'gold-and-purple' {
  return state === 'speaking' ? 'gold' : 'gold-and-purple';
}
