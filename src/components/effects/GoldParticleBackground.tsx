import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { createParticleField, purpleParticleColor, type Particle } from '@/effects/particles';
import { motionConfig, particleCountForIntensity, sessionGlitterPalette, sessionMotion, type IntelligenceMotionState } from '@/theme/motion';
import { useAppearance, useTheme } from '@/preferences/AppearanceContext';
import { useMotionController } from '@/motion/MotionContext';

function Layer({ particles, depth, x, y, phase, energy, width, height }: { particles: Particle[]; depth: 0 | 1 | 2; x: SharedValue<number>; y: SharedValue<number>; phase: SharedValue<number>; energy: SharedValue<number>; width: number; height: number }) {
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * (depth + 1) * 4 + Math.sin(phase.value + depth) * (1.5 + energy.value * (depth + 1)) }, { translateY: y.value * (depth + 1) * 4 + Math.cos(phase.value + depth) * (1.2 + energy.value * depth) }], opacity: 0.55 + Math.sin(phase.value + depth) * 0.08 + energy.value * 0.20 }));
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}><Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}><>{particles.filter((particle) => particle.depth === depth).map((particle, index) => <Circle key={`${depth}-${index}`} cx={particle.x * width / 100} cy={particle.y * height / 100} r={particle.radius * (depth === 2 ? 0.75 : 1)} fill={particle.color} opacity={particle.opacity} />)}</></Svg></Animated.View>;
}

export function GoldParticleBackground({ sessionState, audioLevel = 0 }: { sessionState: IntelligenceMotionState; audioLevel?: number }) {
  const { width, height } = useWindowDimensions();
  const { preferences } = useAppearance();
  const { colors, mode } = useTheme();
  const { active, x, y, reduced, preferenceReady } = useMotionController();
  const phase = useSharedValue(0);
  const energy = useSharedValue(0);
  const response = sessionMotion(sessionState, audioLevel);
  const particles = useMemo(() => createParticleField(particleCountForIntensity(preferences.particleIntensity, width, height), mode), [height, mode, preferences.particleIntensity, width]);
  const visibleParticles = sessionGlitterPalette(sessionState) === 'gold'
    ? particles.filter((particle) => particle.color !== purpleParticleColor)
    : particles;
  useEffect(() => {
    cancelAnimation(phase);
    if (preferenceReady && active && preferences.ambientParticles && !reduced) phase.value = withRepeat(withTiming(Math.PI * 2, { duration: motionConfig.ambientCycleMs }), -1, false);
    else phase.value = 0;
    return () => cancelAnimation(phase);
  }, [active, phase, preferenceReady, preferences.ambientParticles, reduced]);
  useEffect(() => {
    if (active && preferenceReady && preferences.ambientParticles && !reduced) {
      energy.value = withTiming(response.glitter, { duration: 260 });
    } else {
      cancelAnimation(energy);
      energy.value = 0;
    }
    return () => cancelAnimation(energy);
  }, [active, energy, preferenceReady, preferences.ambientParticles, reduced, response.glitter]);
  if (!preferences.ambientParticles) return null;
  return <View pointerEvents="none" style={[styles.container, { backgroundColor: colors.background }]}><Layer particles={visibleParticles} depth={0} x={x} y={y} phase={phase} energy={energy} width={width} height={height} /><Layer particles={visibleParticles} depth={1} x={x} y={y} phase={phase} energy={energy} width={width} height={height} /><Layer particles={visibleParticles} depth={2} x={x} y={y} phase={phase} energy={energy} width={width} height={height} /></View>;
}

const styles = StyleSheet.create({ container: { ...StyleSheet.absoluteFillObject, backgroundColor: '#050505' } });
