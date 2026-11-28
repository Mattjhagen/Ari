import { Stack } from 'expo-router';
import { View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { colors } from '@/theme/colors';
import { AppearanceProvider } from '@/preferences/AppearanceContext';
import { AudioPlaybackProvider } from '@/audio/AudioPlaybackProvider';

export default function RootLayout() {
  return <AppearanceProvider><AudioPlaybackProvider><View style={{ flex: 1, backgroundColor: colors.black }}><StatusBar style="light" /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }} /></View></AudioPlaybackProvider></AppearanceProvider>;
}
