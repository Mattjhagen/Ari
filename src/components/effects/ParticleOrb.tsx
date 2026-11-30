import { useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { createSphereParticles } from '@/effects/particles';
import { motionConfig, orbParticleCountForIntensity, sessionMotion, type IntelligenceMotionState } from '@/theme/motion';
import { useAppearance, useTheme } from '@/preferences/AppearanceContext';
import { useMotionController } from '@/motion/MotionContext';

export type OrbState = IntelligenceMotionState;

export function ParticleOrb({ state = 'idle', size = 190, audioLevel = 0, palette = 'intelligence' }: { state?: OrbState; size?: number; audioLevel?: number; palette?: 'intelligence' | 'connect' }) {
  const { active, reduced, preferenceReady } = useMotionController();
  const { preferences } = useAppearance();
  const { mode, colors } = useTheme();
  const { width, height } = useWindowDimensions();
  const rotation = useSharedValue(0);
  const expansion = useSharedValue(0);
  const count = orbParticleCountForIntensity(preferences.particleIntensity, width, height);
  const particles = useMemo(() => createSphereParticles(count, mode), [count, mode]);
  const response = sessionMotion(state, audioLevel);

  useEffect(() => {
    cancelAnimation(rotation);
    if (preferenceReady && active && !reduced && response.rotationMs > 0) {
      rotation.value = 0;
      rotation.value = withRepeat(withTiming(360, { duration: response.rotationMs, easing: Easing.linear }), -1, false);
    }
    return () => cancelAnimation(rotation);
  }, [active, preferenceReady, reduced, response.rotationMs, rotation]);

  useEffect(() => {
    if (active && preferenceReady && !reduced) expansion.value = withTiming(response.expansion, { duration: 240 });
    else { cancelAnimation(expansion); expansion.value = 0; }
    return () => cancelAnimation(expansion);
  }, [active, expansion, preferenceReady, reduced, response.expansion]);

  const motionEnabled = active && preferenceReady && !reduced;
  const style = useAnimatedStyle(() => ({
    transform: [
      { perspective: 900 },
      { rotateY: motionEnabled ? `${Math.sin(rotation.value * Math.PI / 180) * 4}deg` : '0deg' },
      { rotateX: motionEnabled ? `${Math.cos(rotation.value * Math.PI / 180) * 2.5}deg` : '0deg' },
      { rotateZ: motionEnabled ? `${rotation.value}deg` : '0deg' },
      { scale: 1 + (motionEnabled ? expansion.value + Math.sin(rotation.value * Math.PI / 180) * 0.012 : 0) },
    ],
  }));

  return <Animated.View style={[styles.orb, { width: size, height: size }, style]}>
    <Svg width={size} height={size} viewBox="-50 -50 100 100">
      {particles.map((particle, index) => {
        const z = particle.sphereZ * 0.92 + particle.sphereY * 0.12;
        const perspective = 1 / (1.12 - z * 0.16);
        const x = particle.sphereX * 43 * perspective;
        const y = particle.sphereY * 43 * perspective;
        const radius = particle.radius * perspective * (size / 190);
        const opacity = particle.opacity * (0.38 + ((z + 1) / 2) * 0.62);
        const fill = palette === 'connect' ? (index % 7 === 0 ? colors.purpleMuted : colors.purple) : state === 'error' && index % 29 === 0 ? colors.purpleMuted : particle.color;
        return <Circle key={index} cx={x} cy={y} r={radius} fill={fill} opacity={opacity} />;
      })}
    </Svg>
  </Animated.View>;
}

const styles = StyleSheet.create({ orb: { alignItems: 'center', justifyContent: 'center' } });
