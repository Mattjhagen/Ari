import * as Location from 'expo-location';
import { observeInteractionBoundary, observeLocationBoundary, type InteractionBoundary, type LocationBoundary } from '@/audio/interactionBoundary';
import { getRecordingAuthorization } from '@/services/ariApi';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, PermissionsAndroid, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { randomUUID } from 'expo-crypto';
import { useTheme } from '@/preferences/AppearanceContext';
import { practiceCopy } from '@/workspace/practice';
import { getOrCreateFieldSession, listRecordingSessions, saveRecordingSession, updateRecordingSession } from '@/persistence/database';
import { loadVoicePreference } from '@/onboarding/voicePreferences';
import { assertLocalQueueCapacity, storeEncryptedRecording } from '@/services/secureAudioQueue';
import { audioSessionController } from '@/audio/sessionController';
import { RecordingStateGate, type RecordingStopOrigin } from '@/audio/recordingState';
import { processRecordingOnDevice } from '@/onDevice/processRecording';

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

export function NativeRecordingControl({ accountId, onLevel, onSaved, onRecordingChange, onDurationChange, orbAction, visible = true, practice = 'field-sales' }: { accountId: string; onLevel: (level: number) => void; onSaved: () => void; onRecordingChange?: (recording: boolean) => void; onDurationChange?: (durationMs: number) => void; orbAction?: { current: (() => void) | null }; visible?: boolean; practice?: import('@/workspace/practice').WorkspacePractice }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const [audioRoute, setAudioRoute] = useState('Checking microphone');
  const audioRouteRef = useRef(audioRoute);
  const currentUri = useRef<string | undefined>(undefined);
  const fieldCapture = useRef(false);
  const boundary = useRef<InteractionBoundary | undefined>(undefined);
  const [suggestEnd, setSuggestEnd] = useState(false);
  const [locationAllowed, setLocationAllowed] = useState(false);
  const [movedAndDwelled, setMovedAndDwelled] = useState(false);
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
    const db = recording && !paused ? recorderState.metering ?? -160 : -160;
    onLevel(Math.max(0, Math.min(1, (db + 60) / 60)));
  }, [recorderState.metering, onLevel, paused, recording]);

  useEffect(() => {
    if (!recording || paused || !fieldCapture.current || AppState.currentState !== 'active') {
      boundary.current = undefined;
      setSuggestEnd(false);
      return;
    }
    if (typeof recorderState.metering !== 'number') return;
    const sample = observeInteractionBoundary(boundary.current, Date.now(), recorderState.metering);
    boundary.current = sample.boundary;
    setSuggestEnd(sample.suggestEnd);
  }, [paused, recording, recorderState.metering, recorderState.durationMillis]);

  useEffect(() => {
    if (!recording || !locationAllowed) return;
    let active = true;
    let watcher: Location.LocationSubscription | undefined;
    let locationBoundary: LocationBoundary | undefined;
    let stored = false;
    const appSubscription = AppState.addEventListener('change', state => {
      if (state !== 'active') {
        locationBoundary = locationBoundary && { anchor: locationBoundary.anchor };
        setMovedAndDwelled(false);
      }
    });
    void Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 0 }, ({ coords, timestamp }) => {
      const id = recordingId.current;
      if (!active || !id || !recordingRef.current || AppState.currentState !== 'active') return;
      const sample = observeLocationBoundary(locationBoundary, { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, timestamp });
      locationBoundary = sample.boundary;
      setMovedAndDwelled(sample.movedAndDwelled);
      if (!stored && locationBoundary) {
        stored = true;
        const { latitude, longitude } = locationBoundary.anchor;
        void updateRecordingSession(id, accountId, { interactionLocation: `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` }).catch(() => {});
      }
    }).then(value => { if (active) watcher = value; else value.remove(); }).catch(() => {});
    return () => { active = false; watcher?.remove(); appSubscription.remove(); setMovedAndDwelled(false); };
  }, [accountId, locationAllowed, recording]);

  const elapsedMs = recording ? recorderState.durationMillis ?? 0 : 0;
  useEffect(() => { onDurationChange?.(elapsedMs); }, [onDurationChange, elapsedMs]);

  const stop = useCallback(async (interrupted = false, note?: string, requestedOrigin?: RecordingStopOrigin) => {
    const origin = requestedOrigin ?? (interrupted ? 'system-interruption' : undefined);
    if (finalizing.current || (!recordingRef.current && !recorder.isRecording) || !origin || !commandGate.current.beginStop(origin)) return;
    finalizing.current = true;
    recordingRef.current = false;
    let durationMs = recorderState.durationMillis ?? 0;
    try {
      durationMs = Math.max(recorder.getStatus().durationMillis, durationMs);
      try { await recorder.stop(); } catch (cause) {
        if (!recorder.uri && !recorderState.url) throw cause;
      }
      const sourceUri = recorder.uri ?? recorderState.url;
      const now = Date.now();
      const id = recordingId.current;
      if (!sourceUri) throw new Error('The recording file was not finalized; the session metadata remains for recovery.');
      if (!id) throw new Error('The recording session metadata is missing.');
      let uri: string | undefined;
      let encryptionFailed = false;
      try { uri = await storeEncryptedRecording(sourceUri, accountId, id); }
      catch {
        encryptionFailed = true;
      }
      const voice = await loadVoicePreference(accountId);
      await updateRecordingSession(id, accountId, {
        endedAt: new Date(now).toISOString(), durationMs, localUri: uri ?? sourceUri,
        uploadState: encryptionFailed ? 'finalize_error' : fieldCapture.current ? 'local_only' : 'pending',
        processingState: interrupted || encryptionFailed ? 'interrupted' : fieldCapture.current ? 'saved_local' : 'queued',
        lastError: encryptionFailed ? 'Audio is still in app storage. Ari will retry encryption on next launch.' : note,
        voiceId: voice.voiceId, voiceSpeed: voice.speed, audioRoute,
      });
      if (encryptionFailed) Alert.alert('Recording saved for recovery', 'Ari will retry encrypting the audio on next launch. Keep the device private until then.');
      onSaved();
      if (Platform.OS === 'ios' && uri && !encryptionFailed && !interrupted) {
        void processRecordingOnDevice({ id, accountId, localUri: uri }).then(onSaved).catch(() => { onSaved(); });
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save recording.');
      if (recordingId.current) await updateRecordingSession(recordingId.current, accountId, {
        uploadState: 'finalize_error', processingState: 'interrupted', durationMs,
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
      pausedRef.current = false;
      setPaused(false);
      setRecording(false);
      onRecordingChange?.(false);
      onDurationChange?.(0);
      onLevel(0);
      setAudioRoute('Microphone idle');
      void setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false, shouldPlayInBackground: false, playsInSilentMode: true }).catch(() => {});
    }
  }, [accountId, audioRoute, onDurationChange, onLevel, onRecordingChange, onSaved, recorder, recorderState.durationMillis, recorderState.url]);

  stopRef.current = stop;

  useEffect(() => {
    if (!recording) return;
    if (recorderState.isRecording) observedRecording.current = true;
    if (recordingRef.current && recorderState.mediaServicesDidReset) {
      void stopRef.current(true, 'The operating system reset its audio service. The captured audio was finalized when possible.');
    } else if (recordingRef.current && !pausedRef.current && observedRecording.current && !recorderState.isRecording) {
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
          durationMs: recorder.getStatus().durationMillis,
          localUri: currentUri.current,
          audioRoute: audioRouteRef.current,
        }).catch(() => {});
      } else if (state === 'active' && recordingRef.current) {
        void updateRecordingSession(id!, accountId, { durationMs: recorder.getStatus().durationMillis }).catch(() => {});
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
          durationMs: recorder.getStatus().durationMillis,
          localUri: currentUri.current,
          processingState: 'interrupted',
          lastError: 'Recording ownership ended unexpectedly. Ari will recover the local audio at next startup when possible.',
        }).catch(() => {});
      }
    };
  }, [accountId, recorder]);

  async function start(consentAt?: string) {
    if (recordingRef.current || finalizing.current || !commandGate.current.beginStart()) return;
    setError(null);
    let acquiredId: string | undefined;
    try {
      if (consentAt && (await getRecordingAuthorization(accountId))?.fieldCapture !== true) {
        throw new Error('Field capture is unavailable for this account. No audio was recorded.');
      }
      fieldCapture.current = Boolean(consentAt);
      const useLocation = consentAt && Platform.OS === 'ios' && await Location.requestForegroundPermissionsAsync().then(result => result.granted).catch(() => false);
      setLocationAllowed(Boolean(useLocation));
      const queuedSessions = await listRecordingSessions(accountId);
      await assertLocalQueueCapacity(queuedSessions.map(session => session.localUri));
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error('Microphone permission is required to record.');
      await requestVisibleRecordingNotification();
      const id = `rec_${randomUUID()}`;
      const fieldSessionId = await getOrCreateFieldSession(accountId);
      audioSessionController.acquire({ owner: 'sales-recording', accountId, sessionId: id });
      acquiredId = id;
      await setAudioModeAsync({ allowsRecording: true, allowsBackgroundRecording: true, shouldPlayInBackground: true, playsInSilentMode: true, interruptionMode: 'doNotMix' });
      await recorder.prepareToRecordAsync({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true, android: { ...RecordingPresets.HIGH_QUALITY.android, maxFileSize: MAX_RECORDING_FILE_BYTES } });
      const startTime = Date.now();
      await saveRecordingSession({ id, accountId, fieldSessionId, createdAt: new Date(startTime).toISOString(), durationMs: 0, localUri: recorder.uri ?? undefined, uploadState: 'recording', processingState: 'recording', attempts: 0, audioScope: consentAt ? 'field-consented' : 'synthetic', consentAcknowledgedAt: consentAt, audioRoute: undefined });
      recordingId.current = id;
      recordingRef.current = true;
      recorder.record();
      if (!recorder.isRecording) {
        await recorder.stop().catch(() => {});
        throw new Error('The microphone did not start recording.');
      }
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
    Alert.alert('End this recording?', 'Ari will finalize and encrypt the audio. Field uploads require separate consent.', [
      { text: 'Keep recording', style: 'cancel' },
      { text: 'End and save', style: 'destructive', onPress: () => { void stopRef.current(false, undefined, 'confirmed-user'); } },
    ], { cancelable: true });
  }

  function askToStart() {
    const copy = practiceCopy(practice);
    Alert.alert(copy.consentTitle, copy.consentBody, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Synthetic role-play', onPress: () => { void start(); } },
      { text: copy.startChoice, onPress: () => { void start(new Date().toISOString()); } },
    ]);
  }

  useEffect(() => {
    if (!orbAction) return;
    orbAction.current = visible ? (recording ? askToStop : askToStart) : null;
    return () => { orbAction.current = null; };
  });

  function togglePause() {
    if (finalizing.current || !recordingRef.current) return;
    try {
      if (pausedRef.current) {
        observedRecording.current = false;
        recorder.record();
        if (!recorder.isRecording) throw new Error('The microphone could not resume.');
      } else {
        if (!recorder.isRecording) return;
        recorder.pause();
      }
      pausedRef.current = !pausedRef.current;
      setPaused(pausedRef.current);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not change recording state.');
    }
  }

  const seconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const elapsed = `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
  if (!visible && !recording) return null;
  return <View style={[styles.wrap, !visible && styles.floating]}>
    {recording ? <Pressable accessibilityRole="button" accessibilityLabel="End and save recording" accessibilityHint="Asks for confirmation before the recording ends" onPress={askToStop} style={[styles.button, styles.recording]}>
      <Text style={styles.buttonText}>End recording · {elapsed}</Text>
    </Pressable> : visible ? <Pressable accessibilityRole="button" onPress={askToStart} style={styles.button}><Text style={styles.buttonText}>Start field interaction</Text></Pressable> : null}
    {recording && Platform.OS === 'ios' && <Pressable accessibilityRole="button" onPress={togglePause} style={styles.button}>
      <Text style={styles.buttonText}>{paused ? 'Resume recording' : 'Pause recording'}</Text>
    </Pressable>}
    {suggestEnd && <Text style={styles.note}>A quiet interval may mark the end of this interaction. End and save when ready.</Text>}
    {recording && movedAndDwelled && <Text accessibilityLiveRegion="polite" style={styles.note}>{suggestEnd ? 'Movement and silence suggest a new interaction. End this recording before the next customer.' : 'Location changed. Confirm the interaction boundary manually.'}</Text>}
    <Text accessibilityLiveRegion="polite" style={styles.note}>{error ?? (recording ? paused ? 'Recording paused' : Platform.OS === 'android' ? `Recording is visible in the Android notification · ${audioRoute}` : `Recording · ${audioRoute}` : visible ? 'Field capture requires account access and participant consent' : '')}</Text>
  </View>;
}

function useStyles() { const { colors } = useTheme(); return useMemo(() => StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center', marginTop: 8, gap: 6, zIndex: 10 },
  floating: { position: 'absolute', left: 14, right: 14, bottom: 20, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.goldMuted, borderRadius: 20, padding: 12 },
  button: { backgroundColor: colors.buttonBackground, borderColor: colors.goldBorder, borderWidth: 1, borderRadius: 22, minHeight: 48, paddingHorizontal: 22, justifyContent: 'center' },
  recording: { borderColor: '#BA4E4A' },
  buttonText: { color: colors.buttonText, fontWeight: '500', textAlign: 'center' },
  note: { color: colors.muted, marginTop: 6, fontSize: 12, lineHeight: 18, textAlign: 'center', flexShrink: 1, width: '100%', maxWidth: 340 },
}), [colors]); }
