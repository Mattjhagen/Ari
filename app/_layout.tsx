import { Stack } from 'expo-router';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@/theme/colors';
import { AppearanceProvider } from '@/preferences/AppearanceContext';
import { GoldParticleBackground } from '@/components/effects/GoldParticleBackground';
import { MotionProvider } from '@/motion/MotionContext';

export default function RootLayout() {
  return <AppearanceProvider><MotionProvider><View style={{ flex: 1, backgroundColor: colors.black }}><GoldParticleBackground /><StatusBar style="light" /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }} /></View></MotionProvider></AppearanceProvider>;
}
