import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, PermissionsAndroid, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useTheme } from '@/preferences/AppearanceContext';
import { listRecordingSessions, saveRecordingSession, updateRecordingSession } from '@/persistence/database';
import * as FileSystem from 'expo-file-system/legacy';
import { loadVoicePreference } from '@/onboarding/voicePreferences';
import { assertLocalQueueCapacity, deleteQueuedAudio, storeEncryptedRecording } from '@/services/secureAudioQueue';
import { audioSessionController } from '@/audio/sessionController';
import { RecordingStateGate, type RecordingStopOrigin } from '@/audio/recordingState';

// Keep aligned with backend ARI_MAX_RECORDING_DURATION_MINUTES and the bounded
// single-request upload limit. Long-session chunking is a separate milestone.
const MAX_RECORDING_DURATION_MS = 10 * 60_000;
const MAX_RECORDING_FILE_BYTES = 14 * 1024 * 1024;
const ROUTE_POLL_MS = 1_500;

async function requestVisibleRecordingNotification() {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) return;
  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (await PermissionsAndroid.check(permission)) return;
  const understood = await new Promise<boolean>(resolve => Alert.alert(
    'Keep recording visible',
    'Ari uses an ongoing Android notification while recording so you can see the active session and deliberately end it, including when the screen is locked.',
    [{ text: 'Not now', style: 'cancel', onPress: () => resolve(false) }, { text: 'Continue', onPress: () => resolve(true) }],
    { cancelable: false },
  ));
  if (!understood) throw new Error('Ari needs visible recording notifications before it can start a background-capable session.');
  const result = await PermissionsAndroid.request(permission, {
    title: 'Ari recording notification',
    message: 'Allow Ari to show its ongoing recording status and stop action.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
  });
  if (result !== PermissionsAndroid.RESULTS.GRANTED) throw new Error('Allow Ari notifications to start a visible, background-capable recording.');
}

export function NativeRecordingControl({ accountId, onLevel, onSaved, onRecordingChange, onDurationChange, visible = true }: { accountId: string; onLevel: (level: number) => void; onSaved: () => void; onRecordingChange?: (recording: boolean) => void; onDurationChange?: (durationMs: number) => void; visible?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [audioRoute, setAudioRoute] = useState('Checking microphone');
  const audioRouteRef = useRef(audioRoute);
  const currentUri = useRef<string | undefined>(undefined);
  const startedAt = useRef<number>(0);
  const recordingId = useRef<string | null>(null);
  const recordingRef = useRef(false);
  const observedRecording = useRef(false);
  const finalizing = useRef(false);
  const commandGate = useRef(new RecordingStateGate());
  const stopRef = useRef<(interrupted?: boolean, note?: string, origin?: RecordingStopOrigin) => Promise<void>>(async () => {});
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const recorderState = useAudioRecorderState(recorder, 250);
  audioRouteRef.current = audioRoute;
  currentUri.current = recorder.uri ?? recorderState.url ?? undefined;

  useEffect(() => {
    const db = recorderState.metering ?? -160;
    onLevel(Math.max(0, Math.min(1, (db + 60) / 60)));
  }, [recorderState.metering, onLevel]);

  useEffect(() => {
    onDurationChange?.(recording ? Math.max(recorderState.durationMillis ?? 0, Date.now() - startedAt.current) : 0);
  }, [onDurationChange, recorderState.durationMillis, recording]);

  const stop = useCallback(async (interrupted = false, note?: string, requestedOrigin?: RecordingStopOrigin) => {
    const origin = requestedOrigin ?? (interrupted ? 'system-interruption' : undefined);
    if (finalizing.current || (!recordingRef.current && !recorder.isRecording) || !origin || !commandGate.current.beginStop(origin)) return;
    finalizing.current = true;
    recordingRef.current = false;
    try {
      try { await recorder.stop(); } catch (cause) {
        if (!recorder.uri && !recorderState.url) throw cause;
      }
      const sourceUri = recorder.uri ?? recorderState.url;
      const now = Date.now();
      const id = recordingId.current;
      if (!sourceUri) throw new Error('The recording file was not finalized; the session metadata remains for recovery.');
      if (!id) throw new Error('The recording session metadata is missing.');
      let uri: string | undefined;
      let encryptionError: string | undefined;
      let cleanupError = false;
      try { uri = await storeEncryptedRecording(sourceUri, accountId, id); }
      catch {
        encryptionError = 'The recording could not be encrypted and is not eligible for upload.';
        try { await deleteQueuedAudio(sourceUri); cleanupError = (await FileSystem.getInfoAsync(sourceUri)).exists; }
        catch { cleanupError = true; }
      }
      const voice = await loadVoicePreference(accountId);
      const current = await listRecordingSessions(accountId);
      const existing = current.find(item => item.id === id);
      const durationMs = Math.max(recorderState.durationMillis ?? 0, now - startedAt.current);
      await saveRecordingSession({
        id, accountId, createdAt: existing?.createdAt ?? new Date(startedAt.current).toISOString(), endedAt: new Date(now).toISOString(),
        durationMs, localUri: uri, uploadState: encryptionError ? 'encryption_error' : 'pending',
        processingState: interrupted ? 'interrupted' : 'queued', attempts: 0,
        lastError: cleanupError ? 'Audio encryption failed and plaintext cleanup could not be confirmed. Keep the device private and contact support.' : encryptionError ?? note ?? (interrupted ? 'Audio was interrupted by the system; the finalized recording is preserved.' : undefined),
        voiceId: voice.voiceId, voiceSpeed: voice.speed, audioScope: 'synthetic', audioRoute,
      });
      if (encryptionError) Alert.alert('Recording not uploaded', cleanupError ? 'A plaintext temporary file may remain in app storage. Keep the device private while Ari attempts cleanup.' : 'Ari removed the unencrypted temporary file. Session details remain visible, but the audio could not be recovered securely.');
      recordingId.current = null;
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save recording.');
      if (recordingId.current) await updateRecordingSession(recordingId.current, accountId, {
        uploadState: 'finalize_error', processingState: 'interrupted', durationMs: Math.max(0, Date.now() - startedAt.current),
        lastError: 'Recording finalization was interrupted. Ari will attempt recovery on next launch.',
      }).catch(() => {});
    } finally {
      const id = recordingId.current;
      if (id) audioSessionController.release(id);
      recordingId.current = null;
      finalizing.current = false;
      commandGate.current.finishStop();
      recordingRef.current = false;
      observedRecording.current = false;
      setRecording(false);
      onRecordingChange?.(false);
      onDurationChange?.(0);
      onLevel(0);
      setAudioRoute('Microphone idle');
      void setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false, shouldPlayInBackground: false, playsInSilentMode: true });
    }
  }, [accountId, audioRoute, onDurationChange, onLevel, onRecordingChange, onSaved, recorder, recorderState.durationMillis, recorderState.url]);

  stopRef.current = stop;

  useEffect(() => {
    if (!recording) return;
    if (recorderState.isRecording) observedRecording.current = true;
    if (recordingRef.current && recorderState.mediaServicesDidReset) {
      void stopRef.current(true, 'The operating system reset its audio service. The captured audio was finalized when possible.');
    } else if (recordingRef.current && observedRecording.current && !recorderState.isRecording) {
      void stopRef.current(true, 'The operating system or audio service interrupted capture; the recording was finalized when possible.');
    }
  }, [recording, recorderState.isRecording, recorderState.mediaServicesDidReset]);

  useEffect(() => {
    if (!recording || !recordingId.current) return;
    let active = true;
    let checking = false;
    const pollRoute = async () => {
      if (!active || checking || AppState.currentState !== 'active') return;
      checking = true;
      try {
        const input = await recorder.getCurrentInput();
        if (!active) return;
        const route = input.name || input.type || 'Microphone';
        setAudioRoute(current => current === route ? current : route);
        const session = recordingId.current;
        if (session) void updateRecordingSession(session, accountId, { audioRoute: route }).catch(() => {});
      } catch {
        // Input enumeration is advisory and may be unsupported by a device or
        // audio route. The recorder's interruption state owns stop decisions.
      } finally { checking = false; }
    };
    void pollRoute();
    const timer = setInterval(() => void pollRoute(), ROUTE_POLL_MS);
    return () => { active = false; clearInterval(timer); };
  }, [accountId, recorder, recording]);

  useEffect(() => {
    if (recording && (recorderState.durationMillis ?? 0) >= MAX_RECORDING_DURATION_MS) {
      void stopRef.current(false, 'Ari ended this recording at its 10-minute local safety limit.', 'duration-limit');
    }
  }, [recording, recorderState.durationMillis]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      const id = recordingId.current;
      if (state !== 'active' && recordingRef.current && id) {
        // Expo Audio's native microphone foreground service owns capture while JS is backgrounded.
        // Persist a checkpoint without stopping or encrypting the file that is still being written.
        void updateRecordingSession(id, accountId, {
          durationMs: Math.max(0, Date.now() - startedAt.current),
          localUri: currentUri.current,
          audioRoute: audioRouteRef.current,
        }).catch(() => {});
      } else if (state === 'active' && recordingRef.current) {
        void updateRecordingSession(id!, accountId, { durationMs: Math.max(0, Date.now() - startedAt.current) }).catch(() => {});
      }
    });
    return () => {
      sub.remove();
      // useAudioRecorder owns the native shared object and releases it during
      // hook teardown. Calling recorder.stop() here can race that release.
      // Persist the last known file reference; startup recovery will finalize
      // and encrypt it after an unexpected screen/process teardown.
      const id = recordingId.current;
      if (recordingRef.current && id) {
        void updateRecordingSession(id, accountId, {
          durationMs: Math.max(0, Date.now() - startedAt.current),
          localUri: currentUri.current,
          processingState: 'interrupted',
          lastError: 'Recording ownership ended unexpectedly. Ari will recover the local audio at next startup when possible.',
        }).catch(() => {});
      }
    };
  }, [accountId, recorder]);

  async function start() {
    if (!commandGate.current.beginStart() || recordingRef.current || finalizing.current) return;
    setError(null);
    let acquiredId: string | undefined;
    try {
      const queuedSessions = await listRecordingSessions(accountId);
      await assertLocalQueueCapacity(queuedSessions.map(session => session.localUri));
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error('Microphone permission is required to record.');
      await requestVisibleRecordingNotification();
      const id = `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      audioSessionController.acquire({ owner: 'sales-recording', accountId, sessionId: id });
      acquiredId = id;
      await setAudioModeAsync({ allowsRecording: true, allowsBackgroundRecording: true, shouldPlayInBackground: true, playsInSilentMode: true, interruptionMode: 'doNotMix' });
      await recorder.prepareToRecordAsync({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true, android: { ...RecordingPresets.HIGH_QUALITY.android, maxFileSize: MAX_RECORDING_FILE_BYTES } });
      const startTime = Date.now();
      await saveRecordingSession({ id, accountId, createdAt: new Date(startTime).toISOString(), durationMs: 0, localUri: recorder.uri ?? undefined, uploadState: 'recording', processingState: 'recording', attempts: 0, audioScope: 'synthetic', audioRoute: undefined });
      recordingId.current = id;
      startedAt.current = startTime;
      recordingRef.current = true;
      recorder.record();
      commandGate.current.markRecording();
      setRecording(true);
      onRecordingChange?.(true);
      setAudioRoute('Microphone active');
    } catch (cause) {
      commandGate.current.failStart();
      recordingRef.current = false;
      setError(cause instanceof Error ? cause.message : 'Recording could not start.');
      if (acquiredId) {
        audioSessionController.release(acquiredId);
        await updateRecordingSession(acquiredId, accountId, { uploadState: 'start_failed', processingState: 'failed', endedAt: new Date().toISOString(), lastError: 'Recording did not start. No upload was attempted.' }).catch(() => {});
      }
      recordingId.current = null;
      await setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false, shouldPlayInBackground: false, playsInSilentMode: true }).catch(() => {});
    }
  }

  function askToStop() {
    Alert.alert('End this recording?', 'Ari will finalize and encrypt the audio. It will remain local until an explicitly authorized synthetic upload is available.', [
      { text: 'Keep recording', style: 'cancel' },
      { text: 'End and save', style: 'destructive', onPress: () => { void stopRef.current(false, undefined, 'confirmed-user'); } },
    ], { cancelable: true });
  }

  const elapsedMs = recording ? Math.max(recorderState.durationMillis ?? 0, Date.now() - startedAt.current) : 0;
  const seconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const elapsed = `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
  if (!visible && !recording) return null;
  return <View style={[styles.wrap, !visible && styles.floating]}>
    {recording ? <Pressable accessibilityRole="button" accessibilityLabel="End and save recording" accessibilityHint="Asks for confirmation before the recording ends" onPress={askToStop} style={[styles.button, styles.recording]}>
      <Text style={styles.buttonText}>End recording · {elapsed}</Text>
    </Pressable> : visible ? <Pressable accessibilityRole="button" onPress={() => Alert.alert('Synthetic recording only', 'Record a role-play or other synthetic test conversation. Customer conversations are not enabled for cloud processing.', [
      { text: 'Cancel', style: 'cancel' }, { text: 'Start synthetic recording', onPress: () => { void start(); } },
    ])} style={styles.button}><Text style={styles.buttonText}>Start synthetic recording</Text></Pressable> : null}
    <Text accessibilityLiveRegion="polite" style={styles.note}>{recording ? `Recording is visible in the Android notification · ${audioRoute}` : error ?? (visible ? 'Synthetic test recordings only\nCustomer recording and processing are disabled' : '')}</Text>
  </View>;
}

function useStyles() { const { colors } = useTheme(); return useMemo(() => StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center', marginTop: 8, zIndex: 10 },
  floating: { position: 'absolute', left: 14, right: 14, bottom: 20, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.goldMuted, borderRadius: 20, padding: 12 },
  button: { backgroundColor: colors.buttonBackground, borderColor: colors.goldBorder, borderWidth: 1, borderRadius: 22, minHeight: 46, paddingHorizontal: 22, justifyContent: 'center' },
  recording: { borderColor: '#BA4E4A' },
  buttonText: { color: colors.buttonText, fontWeight: '500', textAlign: 'center' },
  note: { color: colors.muted, marginTop: 6, fontSize: 12, lineHeight: 18, textAlign: 'center', flexShrink: 1, width: '100%', maxWidth: 340 },
}), [colors]); }
