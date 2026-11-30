import { Stack } from 'expo-router';
import { useEffect } from 'react';
import { Appearance, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import * as NavigationBar from 'expo-navigation-bar';
import * as SystemUI from 'expo-system-ui';
import { AppearanceProvider } from '@/preferences/AppearanceContext';
import { AudioPlaybackProvider } from '@/audio/AudioPlaybackProvider';
import { useAppearance, useTheme } from '@/preferences/AppearanceContext';
import { initializeLiveKit } from '@/connect/initializeLiveKit';

export default function RootLayout() {
  return <AppearanceProvider><AudioPlaybackProvider><ThemedApp /></AudioPlaybackProvider></AppearanceProvider>;
}

function ThemedApp() {
  const { colors, mode } = useTheme();
  const { preferences } = useAppearance();
  useEffect(() => { initializeLiveKit(); }, []);
  useEffect(() => {
    Appearance.setColorScheme(preferences.themeMode === 'system' ? null : mode);
    void SystemUI.setBackgroundColorAsync(colors.background).catch(() => {});
    void NavigationBar.setBackgroundColorAsync(colors.background).catch(() => {});
    void NavigationBar.setButtonStyleAsync(mode === 'dark' ? 'light' : 'dark').catch(() => {});
  }, [colors.background, mode, preferences.themeMode]);
  return <View style={{ flex: 1, backgroundColor: colors.background }}><StatusBar style={mode === 'dark' ? 'light' : 'dark'} backgroundColor={colors.background} /><Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: 'transparent' } }} /></View>;
}
