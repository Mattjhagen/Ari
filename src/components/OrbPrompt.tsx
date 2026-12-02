import { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useMotionController } from '@/motion/MotionContext';
import { useTheme } from '@/preferences/AppearanceContext';
import { practiceCopy, type WorkspacePractice } from '@/workspace/practice';

export function OrbPrompt({ paused, practice = 'field-sales' }: { paused: boolean; practice?: WorkspacePractice }) {
  const styles = useStyles();
  const { active, reduced, preferenceReady } = useMotionController();
  const [index, setIndex] = useState(0);
  const animate = active && preferenceReady && !reduced && !paused;
  const copy = practiceCopy(practice);
  const examples = copy.prompts;

  useEffect(() => {
    if (!animate) return;
    const timer = setInterval(() => setIndex((current) => (current + 1) % examples.length), 4100);
    return () => clearInterval(timer);
  }, [animate, examples.length]);
  const example = <Text style={styles.example}>“{examples[index]}”</Text>;
  return (
    <View style={styles.container}>
      <Text style={styles.instruction}>{copy.orbInstruction}</Text>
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
