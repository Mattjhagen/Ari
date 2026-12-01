import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useMotionController } from '@/motion/MotionContext';
import { useTheme } from '@/preferences/AppearanceContext';

const examples = [
  'Brief me on my day',
  'What’s my next callback?',
  'Summarize my manager’s update',
  'Find news relevant to my territory',
  'Help me practice a sales objection',
];

export function OrbPrompt({ paused }: { paused: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { active, reduced, preferenceReady } = useMotionController();
  const [index, setIndex] = useState(0);
  const animate = active && preferenceReady && !reduced && !paused;

  useEffect(() => {
    if (!animate) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % examples.length), 4100);
    return () => clearInterval(timer);
  }, [animate]);

  const example = <Text style={styles.example}>“{examples[index]}”</Text>;
  return (
    <View style={styles.container}>
      <Text style={styles.instruction}>Tap the orb to start a field session</Text>
      <View style={styles.exampleSlot}>
        {animate ? (
          <Animated.View key={index} entering={FadeInUp.duration(300)} exiting={FadeOutUp.duration(200)} style={styles.animatedLine}>
            {example}
          </Animated.View>
        ) : example}
      </View>
    </View>
  );
}

function useStyles() { const { colors } = useTheme(); return useMemo(() => StyleSheet.create({
  container: { alignItems: 'center', marginTop: 8, width: '94%' },
  instruction: { color: colors.muted, fontSize: 15, letterSpacing: 0.4, textAlign: 'center' },
  exampleSlot: { width: '100%', minHeight: 44, marginTop: 8, alignItems: 'center' },
  animatedLine: { position: 'absolute', top: 0, left: 0, right: 0 },
  example: { color: colors.goldBright, fontSize: 14, fontWeight: '500', textAlign: 'center' },
}), [colors]); }
