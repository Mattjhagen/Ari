import { useMemo, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { AppearanceMode } from '@/theme/colors';
import { useAppearance, useTheme } from '@/preferences/AppearanceContext';
import { VoicePreferencesPanel } from '@/components/VoicePreferencesPanel';

const steps = [
  { title: 'Microphone', icon: 'mic-outline', permission: PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, why: 'Use your voice to talk with Ari when voice sessions are available. Access lets you start a session from the orb.' },
  { title: 'Location', icon: 'location-outline', permission: PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION, why: 'Approximate location can help Ari show nearby territory context when you ask for it.' },
  { title: 'Physical activity', icon: 'walk-outline', permission: PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION, why: 'Activity recognition can help future field features tell when you’re walking or moving between stops.' },
  { title: 'Calendar', icon: 'calendar-outline', permission: PermissionsAndroid.PERMISSIONS.READ_CALENDAR, why: 'Read access can help Ari include appointments and callbacks in a daily briefing.' },
] as const;

export function AgentSetup({ initialName, accountId, onComplete }: { initialName: string; accountId: string; onComplete: (name: string) => Promise<void> }) {
  const styles = useStyles();
  const { colors, mode } = useTheme();
  const { preferences, update } = useAppearance();
  const [name, setName] = useState(initialName === 'Field' ? '' : initialName);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const insets = useSafeAreaInsets();
  const permission = page > 3 ? steps[page - 4] : undefined;
  const supported = Platform.OS === 'android' && (permission?.title !== 'Physical activity' || Number(Platform.Version) >= 29);
  const last = page === steps.length + 4;

  function advance() {
    setMessage('');
    setPage((previous) => previous + 1);
  }

  async function allow() {
    if (!permission || !supported || busy) return;
    setBusy(true);
    try {
      const result = await PermissionsAndroid.request(permission.permission);
      if (result === PermissionsAndroid.RESULTS.GRANTED) {
        advance();
      } else {
        setMessage('Access skipped. You can continue setup.');
      }
    } catch {
      setMessage('Access could not be requested on this device. You can continue setup.');
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    if (busy) return;
    setBusy(true);
    try {
      await onComplete(name);
    } catch {
      setMessage('Setup could not be saved. Please try again.');
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 28 }]}>
        {page > 0 && <Pressable accessibilityRole="button" accessibilityLabel="Previous setup step" disabled={busy} onPress={() => { setMessage(''); setPage(page - 1); }} style={styles.back}>
          <Ionicons name="arrow-back" size={22} color={colors.cream} />
        </Pressable>}
        <Text style={styles.progress}>SETUP {page + 1} / {steps.length + 5}</Text>
        <Ionicons name={permission?.icon ?? (page === 0 ? 'sparkles-outline' : page === 1 ? 'chatbubble-ellipses-outline' : page === 2 ? 'color-palette-outline' : page === 3 ? 'volume-high-outline' : 'radio-button-on-outline')} size={34} color={colors.gold} />
        <Text accessibilityRole="header" style={styles.title}>{permission?.title ?? (page === 0 ? 'Meet Ari' : page === 1 ? 'Name your agent' : page === 2 ? 'Choose your appearance' : page === 3 ? 'Choose Ari’s voice' : 'Start with the orb')}</Text>
        <Text style={styles.body}>{permission?.why ?? (page === 0 ? 'Set up your workspace in a few steps. Every permission is optional.' : page === 1 ? 'Choose the name that appears under the orb. You can change it in Settings.' : page === 2 ? 'Preview Light, Dark or System. Your choice applies now and can be changed later.' : page === 3 ? 'Choose the voice Ari uses for coaching and spoken briefings. This only changes presentation.' : 'Tap the orb on Today to start. Find your saved work from History.')}</Text>
        {page === 1 && <TextInput accessibilityLabel="Agent name" placeholder="Field" placeholderTextColor={colors.muted} autoCapitalize="words" maxLength={40} value={name} onChangeText={setName} style={styles.input} />}
        {page === 2 && <AppearancePicker value={preferences.themeMode} onChange={themeMode => { void update({ themeMode }); }} />}
        {page === 3 && <VoicePreferencesPanel accountId={accountId} compact />}
        {permission && <Text style={styles.note}>{supported ? 'This build does not read or record data from this permission.' : 'This permission can’t be requested on this device in this build.'}</Text>}
        {message !== '' && <Text accessibilityLiveRegion="polite" style={styles.note}>{message}</Text>}
        {busy && <ActivityIndicator color={colors.gold} />}
        {permission && supported && message === ''
          ? <>
              <Pressable disabled={busy} accessibilityRole="button" onPress={() => void allow()} style={styles.button}><Text style={styles.buttonText}>Allow {permission.title.toLowerCase()}</Text></Pressable>
              <Pressable disabled={busy} accessibilityRole="button" onPress={advance} style={styles.secondary}><Text style={styles.secondaryText}>Skip for now</Text></Pressable>
            </>
          : <Pressable disabled={busy} accessibilityRole="button" onPress={last ? () => void finish() : advance} style={styles.button}><Text style={styles.buttonText}>{last ? 'Open Today' : 'Continue'}</Text></Pressable>}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function AppearancePicker({ value, onChange }: { value: AppearanceMode; onChange: (mode: AppearanceMode) => void }) {
  const styles = useStyles();
  const { mode } = useTheme();
  return <View accessibilityRole="radiogroup" style={styles.appearanceChoices}>{(['light', 'dark', 'system'] as const).map(choice => <Pressable key={choice} accessibilityRole="radio" accessibilityLabel={`${choice[0].toUpperCase()}${choice.slice(1)} appearance preview`} accessibilityState={{ selected: value === choice }} onPress={() => onChange(choice)} style={[styles.appearanceChoice, value === choice && styles.appearanceChoiceSelected]}><View style={[styles.previewSurface, choice === 'light' ? styles.previewLight : styles.previewDark]}><View style={styles.previewOrb} /><View style={[styles.previewTextLine, choice === 'light' && styles.previewLightLine]} /></View><Text style={[styles.appearanceLabel, value === choice && styles.appearanceLabelSelected]}>{choice[0].toUpperCase()}{choice.slice(1)}{choice === 'system' ? ` · ${mode}` : ''}</Text></Pressable>)}</View>;
}

function useStyles() {
  const { colors } = useTheme();
  return useMemo(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 30, gap: 16 },
  back: { minWidth: 48, minHeight: 48, alignSelf: 'flex-start', justifyContent: 'center' },
  progress: { color: colors.gold, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  title: { color: colors.cream, fontSize: 34, fontWeight: '600' },
  body: { color: colors.cream, fontSize: 17, lineHeight: 26 },
  note: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  input: { color: colors.cream, minHeight: 52, backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, fontSize: 17 },
  button: { minHeight: 52, justifyContent: 'center', alignItems: 'center', padding: 12, borderRadius: 24, backgroundColor: colors.buttonBackground, borderColor: colors.goldBorder, borderWidth: 1 },
  buttonText: { color: colors.buttonText, fontSize: 16, fontWeight: '500', textAlign: 'center' },
  secondary: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: colors.cream, fontSize: 15 },
  appearanceChoices: { flexDirection: 'row', gap: 8 }, appearanceChoice: { flex: 1, gap: 8, alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 8 }, appearanceChoiceSelected: { borderColor: colors.goldBorder }, previewSurface: { width: '100%', height: 52, borderRadius: 8, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }, previewLight: { backgroundColor: '#F7F6F2' }, previewDark: { backgroundColor: '#050505' }, previewOrb: { width: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: '#D5AF34', backgroundColor: '#11100E' }, previewTextLine: { position: 'absolute', bottom: 8, width: '55%', height: 2, backgroundColor: '#D5AF34' }, previewLightLine: { backgroundColor: '#795A00' }, appearanceLabel: { color: colors.muted, fontSize: 11, textAlign: 'center' }, appearanceLabelSelected: { color: colors.gold, fontWeight: '600' },
  }), [colors]);
}
