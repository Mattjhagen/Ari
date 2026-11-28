import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme/colors';
import { VoicePreferencesPanel } from '@/components/VoicePreferencesPanel';

const steps = [
  { title: 'Microphone', icon: 'mic-outline', permission: PermissionsAndroid.PERMISSIONS.RECORD_AUDIO, why: 'Use your voice to talk with Field when voice sessions are available. Access lets you start a session from the orb.' },
  { title: 'Location', icon: 'location-outline', permission: PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION, why: 'Approximate location can help Field show nearby territory context when you ask for it.' },
  { title: 'Physical activity', icon: 'walk-outline', permission: PermissionsAndroid.PERMISSIONS.ACTIVITY_RECOGNITION, why: 'Activity recognition can help future field features tell when you’re walking or moving between stops.' },
  { title: 'Calendar', icon: 'calendar-outline', permission: PermissionsAndroid.PERMISSIONS.READ_CALENDAR, why: 'Read access can help Field include appointments and callbacks in a daily briefing.' },
] as const;

export function AgentSetup({ initialName, accountId, onComplete }: { initialName: string; accountId: string; onComplete: (name: string) => Promise<void> }) {
  const [name, setName] = useState(initialName === 'Field' ? '' : initialName);
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const insets = useSafeAreaInsets();
  const permission = page > 2 ? steps[page - 3] : undefined;
  const supported = Platform.OS === 'android' && (permission?.title !== 'Physical activity' || Number(Platform.Version) >= 29);
  const last = page === steps.length + 3;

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
        <Text style={styles.progress}>SETUP {page + 1} / {steps.length + 4}</Text>
        <Ionicons name={permission?.icon ?? (page === 0 ? 'sparkles-outline' : page === 1 ? 'chatbubble-ellipses-outline' : page === 2 ? 'volume-high-outline' : 'radio-button-on-outline')} size={34} color={colors.gold} />
        <Text accessibilityRole="header" style={styles.title}>{permission?.title ?? (page === 0 ? 'Meet Ari' : page === 1 ? 'Name your agent' : page === 2 ? 'Choose Ari’s voice' : 'Start with the orb')}</Text>
        <Text style={styles.body}>{permission?.why ?? (page === 0 ? 'Set up your workspace in a few steps. Every permission is optional.' : page === 1 ? 'Choose the name that appears under the orb. You can change it in Settings.' : page === 2 ? 'Choose the voice Ari uses for coaching and spoken briefings. This only changes presentation.' : 'Tap the orb on Today to start. Find past conversations from the history button.')}</Text>
        {page === 1 && <TextInput accessibilityLabel="Agent name" placeholder="Field" placeholderTextColor={colors.muted} autoCapitalize="words" maxLength={40} value={name} onChangeText={setName} style={styles.input} />}
        {page === 2 && <VoicePreferencesPanel accountId={accountId} compact />}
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

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.black },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 30, gap: 16 },
  back: { minWidth: 48, minHeight: 48, alignSelf: 'flex-start', justifyContent: 'center' },
  progress: { color: colors.gold, fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  title: { color: colors.cream, fontSize: 34, fontWeight: '600' },
  body: { color: colors.cream, fontSize: 17, lineHeight: 26 },
  note: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  input: { color: colors.cream, minHeight: 52, backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, fontSize: 17 },
  button: { minHeight: 52, justifyContent: 'center', alignItems: 'center', padding: 12, borderRadius: 24, backgroundColor: colors.gold },
  buttonText: { color: colors.black, fontSize: 16, fontWeight: '700', textAlign: 'center' },
  secondary: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: colors.cream, fontSize: 15 },
});
