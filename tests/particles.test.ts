import { createParticleField, createSphereParticles } from '@/effects/particles';
import { sessionGlitterPalette, sessionMotion, motionConfig, orbParticleCountForIntensity } from '@/theme/motion';

describe('ambient particle field', () => {
  it('creates a bounded deterministic field with depth and restrained highlights', () => {
    const particles = createParticleField(motionConfig.particleCount);
    expect(particles).toHaveLength(motionConfig.particleCount);
    expect(new Set(particles.map((particle) => particle.depth))).toEqual(new Set([0, 1, 2]));
    expect(particles.every((particle) => particle.x >= 0 && particle.x <= 100 && particle.y >= 0 && particle.y <= 100)).toBe(true);
    expect(particles.filter((particle) => particle.color === '#A96AE8').length).toBeLessThan(particles.length / 3);
  });

  it('creates a projected sphere distribution instead of a flattened ring', () => {
    const particles = createSphereParticles(motionConfig.orbParticleCount);
    expect(particles).toHaveLength(motionConfig.orbParticleCount);
    expect(particles.some((particle) => particle.sphereZ > 0.7)).toBe(true);
    expect(particles.some((particle) => particle.sphereZ < -0.7)).toBe(true);
    expect(particles.every((particle) => Math.abs(particle.sphereX) <= 1 && Math.abs(particle.sphereY) <= 1 && Math.abs(particle.sphereZ) <= 1)).toBe(true);
  });

  it('scales orb density with the persistent intensity setting and stays in the visual target range', () => {
    expect(orbParticleCountForIntensity('low')).toBeGreaterThanOrEqual(700);
    expect(orbParticleCountForIntensity('medium')).toBe(1200);
    expect(orbParticleCountForIntensity('high')).toBe(1500);
    expect(orbParticleCountForIntensity('high', 320, 640)).toBeLessThan(1500);
  });

  it('uses small particles with sparse purple accents in both palettes', () => {
    const points = createSphereParticles(1200, 'dark');
    const accents = points.filter(point => point.color === '#A96AE8');
    expect(accents.length).toBeGreaterThan(20);
    expect(accents.length).toBeLessThan(60);
    expect(Math.max(...points.map(point => point.radius))).toBeLessThan(0.6);
    expect(createSphereParticles(1200, 'light').some(point => point.color === '#63418F')).toBe(true);
  });
});

test('reacts to bounded audio levels while keeping idle and paused calm', () => {
  expect(sessionMotion('idle', 1).glitter).toBe(0);
  expect(sessionMotion('paused', 1).rotationMs).toBe(0);
  expect(sessionMotion('listening', 0.8).glitter).toBeGreaterThan(sessionMotion('listening', 0).glitter);
  expect(sessionMotion('speaking', 0.8).expansion).toBeGreaterThan(sessionMotion('listening', 0.8).expansion);
  expect(sessionMotion('speaking', 3)).toEqual(sessionMotion('speaking', 1));
  expect(sessionMotion('listening', NaN)).toEqual(sessionMotion('listening', 0));
});

test('uses purple and gold for listening and only gold for speaking', () => {
  expect(sessionGlitterPalette('listening')).toBe('gold-and-purple');
  expect(sessionGlitterPalette('speaking')).toBe('gold');
});
