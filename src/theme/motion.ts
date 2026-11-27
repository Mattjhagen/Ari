export const motionConfig = {
  sensorIntervalMs: 80,
  smoothing: 0.12,
  maxParallax: 14,
  particleCount: 42,
  maxParticleCount: 64,
  orbParticleCount: 72,
  ambientCycleMs: 18000,
};

export type ParticleIntensity = 'low' | 'medium' | 'high';

export function particleCountForIntensity(intensity: ParticleIntensity, width = 390, height = 844) {
  const multiplier = intensity === 'low' ? 0.62 : intensity === 'high' ? 1.45 : 1;
  const areaScale = Math.max(0.82, Math.min(1.18, Math.sqrt((width * height) / (390 * 844))));
  return Math.min(motionConfig.maxParticleCount, Math.max(18, Math.round(motionConfig.particleCount * multiplier * areaScale)));
}
