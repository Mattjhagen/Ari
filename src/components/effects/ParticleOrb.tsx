import { useEffect, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { cancelAnimation, Easing, createAnimatedComponent, useAnimatedProps, useAnimatedStyle, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { createSphereParticles, purpleParticleColor, type SphereParticle } from '@/effects/particles';
import { motionConfig, sessionMotion, type IntelligenceMotionState } from '@/theme/motion';
import { useMotionController } from '@/motion/MotionContext';

export type OrbState = IntelligenceMotionState;
const AnimatedCircle = createAnimatedComponent(Circle);

function OrbParticle({ particle, rotation, tint, size }: { particle: SphereParticle; rotation: SharedValue<number>; tint: string; size: number }) {
  const animatedProps = useAnimatedProps(() => {
    const angle = rotation.value * Math.PI / 180;
    const x1 = particle.sphereX * Math.cos(angle) + particle.sphereZ * Math.sin(angle);
    const z1 = -particle.sphereX * Math.sin(angle) + particle.sphereZ * Math.cos(angle);
    const tilt = 0.26 + Math.sin(angle) * 0.12;
    const y2 = particle.sphereY * Math.cos(tilt) - z1 * Math.sin(tilt);
    const z2 = particle.sphereY * Math.sin(tilt) + z1 * Math.cos(tilt);
    const perspective = 1 / (1.12 - z2 * 0.16);
    return { cx: x1 * 43 * perspective, cy: y2 * 43 * perspective, r: particle.radius * perspective * (size / 190), opacity: 0.12 + ((z2 + 1) / 2) * 0.7 };
  });
  return <AnimatedCircle animatedProps={animatedProps} fill={particle.sphereZ > 0.72 ? '#F3D46A' : tint} />;
}

export function ParticleOrb({ state = 'idle', size = 190, audioLevel = 0 }: { state?: OrbState; size?: number; audioLevel?: number }) {
  const { active, x, y, reduced, preferenceReady } = useMotionController();
  const rotation = useSharedValue(0);
  const particles = useMemo(() => createSphereParticles(motionConfig.orbParticleCount), []);
  const expansion = useSharedValue(0);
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
    if (active && preferenceReady && !reduced) {
      expansion.value = withTiming(response.expansion, { duration: 240 });
    } else {
      cancelAnimation(expansion);
      expansion.value = 0;
    }
    return () => cancelAnimation(expansion);
  }, [active, expansion, preferenceReady, reduced, response.expansion]);
  const motionEnabled = active && preferenceReady && !reduced;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.value * 4 },
      { translateY: y.value * 4 },
      { scale: 1 + (motionEnabled ? expansion.value + Math.sin((rotation.value * Math.PI) / 180) * 0.026 : 0) },
    ],
  }));
  const isListening = state === 'listening' || state === 'recording';
  const tint = state === 'error' ? '#C06AE8' : state === 'processing' ? '#F3D46A' : '#D5AF34';
  return <Animated.View style={[styles.orb, { width: size, height: size }, style]}><Svg width={size} height={size} viewBox="-50 -50 100 100">{particles.map((particle, index) => <OrbParticle key={index} particle={particle} rotation={rotation} tint={isListening && index % 7 === 0 ? purpleParticleColor : tint} size={size} />)}</Svg></Animated.View>;
}

const styles = StyleSheet.create({ orb: { alignItems: 'center', justifyContent: 'center' } });
