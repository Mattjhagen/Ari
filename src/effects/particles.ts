export type Particle = { x: number; y: number; depth: 0 | 1 | 2; radius: number; opacity: number; color: string };
export type SphereParticle = Particle & { sphereX: number; sphereY: number; sphereZ: number };

export const purpleParticleColor = '#A96AE8';
const colors = ['#D5AF34', '#F3D46A', '#A8892B', purpleParticleColor];

export function createParticleField(count: number): Particle[] {
  let seed = 9127;
  const next = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  return Array.from({ length: count }, (_, index) => ({
    x: Math.round(next() * 1000) / 10,
    y: Math.round(next() * 1000) / 10,
    depth: (index % 3) as 0 | 1 | 2,
    radius: 0.45 + next() * (index % 3 === 0 ? 1.4 : 0.9),
    opacity: 0.18 + next() * 0.55,
    color: colors[index % colors.length],
  }));
}

export function createSphereParticles(count: number): SphereParticle[] {
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  return Array.from({ length: count }, (_, index) => {
    const y = 1 - (index / Math.max(1, count - 1)) * 2;
    const radius = Math.sqrt(1 - y * y);
    const theta = goldenAngle * index;
    return { x: 0, y: 0, depth: (index % 3) as 0 | 1 | 2, radius: 0.55 + (index % 4) * 0.14, opacity: 0.7, color: colors[index % colors.length], sphereX: Math.cos(theta) * radius, sphereY: y, sphereZ: Math.sin(theta) * radius };
  });
}
