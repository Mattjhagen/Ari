import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Alert, AppState, PermissionsAndroid, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { useTheme } from '@/preferences/AppearanceContext';
import { getOrCreateFieldSession, listRecordingSessions, saveRecordingSession, updateRecordingSession } from '@/persistence/database';
import * as FileSystem from 'expo-file-system/legacy';
import * as Crypto from 'expo-crypto';
import * as Location from 'expo-location';
import { loadVoicePreference } from '@/onboarding/voicePreferences';
import { getRecordingAuthorization } from '@/services/ariApi';
import { assertLocalQueueCapacity, deleteQueuedAudio, storeEncryptedRecording } from '@/services/secureAudioQueue';
import { audioSessionController } from '@/audio/sessionController';
import { RecordingStateGate, type RecordingStopOrigin } from '@/audio/recordingState';
import { InteractionSegmentation, type BoundarySuggestion, type InteractionLocation } from '@/services/interactionSegmentation';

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

export type NativeRecordingControlHandle = {
  requestFieldSession: () => void;
};

export const NativeRecordingControl = forwardRef<NativeRecordingControlHandle, { accountId: string; onLevel: (level: number) => void; onSaved: () => void; onRecordingChange?: (recording: boolean) => void; onDurationChange?: (durationMs: number) => void; visible?: boolean }>(function NativeRecordingControl({ accountId, onLevel, onSaved, onRecordingChange, onDurationChange, visible = true }, ref) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [recording, setRecording] = useState(false);
  const [boundarySuggestion, setBoundarySuggestion] = useState<BoundarySuggestion | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [audioRoute, setAudioRoute] = useState('Checking microphone');
  const audioRouteRef = useRef(audioRoute);
  const currentUri = useRef<string | undefined>(undefined);
  const startedAt = useRef<number>(0);
  const recordingId = useRef<string | null>(null);
  const recordingScope = useRef<'synthetic' | 'field-consented'>('synthetic');
  const consentAcknowledgedAt = useRef<string | undefined>(undefined);
  const recordingRef = useRef(false);
  const observedRecording = useRef(false);
  const finalizing = useRef(false);
  const boundaryPaused = useRef(false);
  const pauseStartedAt = useRef(0);
  const totalPausedMs = useRef(0);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);
  const lastLocation = useRef<InteractionLocation | null>(null);
  const segmenter = useRef(new InteractionSegmentation());
  const commandGate = useRef(new RecordingStateGate());
  const stopRef = useRef<(interrupted?: boolean, note?: string, origin?: RecordingStopOrigin) => Promise<void>>(async () => {});
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const recorderState = useAudioRecorderState(recorder, 250);
  audioRouteRef.current = audioRoute;
  currentUri.current = recorder.uri ?? recorderState.url ?? undefined;

  const pauseForBoundaryReview = useCallback((suggestion: BoundarySuggestion) => {
    if (!recordingRef.current || boundaryPaused.current || finalizing.current) return;
    try {
      recorder.pause();
      boundaryPaused.current = true;
      pauseStartedAt.current = Date.now();
      setBoundarySuggestion(suggestion);
      setAudioRoute('Microphone paused · review interaction boundary');
    } catch { /* If pause is unsupported, preserve capture and ask for a manual boundary. */ }
  }, [recorder]);

  async function startLocationAssist() {
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') return;
      const current = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const first = {
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
        accuracyMeters: current.coords.accuracy ?? Number.POSITIVE_INFINITY,
      };
      if (Number.isFinite(first.accuracyMeters) && first.accuracyMeters <= 45) {
        lastLocation.current = first;
        const id = recordingId.current;
        if (id) void updateRecordingSession(id, accountId, { locationLatitude: first.latitude, locationLongitude: first.longitude, locationAccuracyM: first.accuracyMeters }).catch(() => {});
      }
      segmenter.current.observeLocation(first, Date.now());
      locationSubscription.current?.remove();
      locationSubscription.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 5, timeInterval: 4_000 },
        position => {
          const sample = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracyMeters: position.coords.accuracy ?? Number.POSITIVE_INFINITY,
          };
          if (Number.isFinite(sample.accuracyMeters) && sample.accuracyMeters <= 45) lastLocation.current = sample;
          segmenter.current.observeLocation(sample, Date.now());
        },
      );
    } catch {
      // Location is assistive. Recording continues; silence can still prompt a review.
    }
  }

  const resumeSameInteraction = useCallback(() => {
    if (!recordingRef.current || !boundaryPaused.current || finalizing.current) return;
    try {
      recorder.record();
      totalPausedMs.current += Math.max(0, Date.now() - pauseStartedAt.current);
      pauseStartedAt.current = 0;
      boundaryPaused.current = false;
      setBoundarySuggestion(null);
      segmenter.current.resumeSameInteraction(Date.now());
      onRecordingChange?.(true);
      setAudioRoute('Microphone active');
    } catch { setError('Ari could not resume this interaction. Finish and save it, then start again only after confirming consent.'); }
  }, [onRecordingChange, recorder]);

  useEffect(() => {
    const db = recorderState.metering ?? -160;
    const level = Math.max(0, Math.min(1, (db + 60) / 60));
    onLevel(level);
    if (recordingRef.current && recordingScope.current === 'field-consented' && !boundaryPaused.current) {
      const suggestion = segmenter.current.observeAudio(level, Date.now());
      if (suggestion) pauseForBoundaryReview(suggestion);
    }
  }, [recorderState.metering, onLevel, pauseForBoundaryReview]);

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
      const scope = recordingScope.current;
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
      const pausedMs = totalPausedMs.current + (boundaryPaused.current ? Math.max(0, now - pauseStartedAt.current) : 0);
      const durationMs = Math.max(recorderState.durationMillis ?? 0, now - startedAt.current - pausedMs);
      await saveRecordingSession({
        id, accountId, fieldSessionId: existing?.fieldSessionId, createdAt: existing?.createdAt ?? new Date(startedAt.current).toISOString(), endedAt: new Date(now).toISOString(),
        durationMs, localUri: uri, uploadState: encryptionError ? 'encryption_error' : scope === 'field-consented' ? 'local_only' : 'pending',
        processingState: scope === 'field-consented' ? 'saved_local' : interrupted ? 'interrupted' : 'queued', attempts: 0,
        lastError: cleanupError ? 'Audio encryption failed and plaintext cleanup could not be confirmed. Keep the device private and contact support.' : encryptionError ?? (scope === 'field-consented' ? 'Field audio is encrypted on this device only. Cloud upload and AI processing are disabled.' : note ?? (interrupted ? 'Audio was interrupted by the system; the finalized recording is preserved.' : undefined)),
        voiceId: voice.voiceId, voiceSpeed: voice.speed, audioScope: scope, consentAcknowledgedAt: consentAcknowledgedAt.current, audioRoute,
        locationLatitude: lastLocation.current?.latitude, locationLongitude: lastLocation.current?.longitude, locationAccuracyM: lastLocation.current?.accuracyMeters,
        estimatedAddress: existing?.estimatedAddress, addressConfidence: existing?.addressConfidence, outcome: existing?.outcome, followUp: existing?.followUp,
      });
      if (encryptionError) Alert.alert('Recording not uploaded', cleanupError ? 'A plaintext temporary file may remain in app storage. Keep the device private while Ari attempts cleanup.' : 'Ari removed the unencrypted temporary file. Session details remain visible, but the audio could not be recovered securely.');
      recordingId.current = null;
      locationSubscription.current?.remove(); locationSubscription.current = null;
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
      locationSubscription.current?.remove(); locationSubscription.current = null;
      finalizing.current = false;
      boundaryPaused.current = false; pauseStartedAt.current = 0; totalPausedMs.current = 0; lastLocation.current = null;
      setBoundarySuggestion(null);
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
    if (recordingRef.current && !boundaryPaused.current && recorderState.mediaServicesDidReset) {
      void stopRef.current(true, 'The operating system reset its audio service. The captured audio was finalized when possible.');
    } else if (recordingRef.current && !boundaryPaused.current && observedRecording.current && !recorderState.isRecording) {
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
      locationSubscription.current?.remove();
      locationSubscription.current = null;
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

  async function start(scope: 'synthetic' | 'field-consented', consentAt?: string) {
    if (!commandGate.current.beginStart() || recordingRef.current || finalizing.current) return;
    setError(null);
    let acquiredId: string | undefined;
    try {
      if (scope === 'field-consented' && !(await getRecordingAuthorization(accountId)).fieldCapture) throw new Error('Field capture is not provisioned for this account. The backend owner must grant the field-capture scope; no audio was recorded.');
      const queuedSessions = await listRecordingSessions(accountId);
      await assertLocalQueueCapacity(queuedSessions.map(session => session.localUri));
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error('Microphone permission is required to record.');
      await requestVisibleRecordingNotification();
      const id = `rec_${Crypto.randomUUID()}`;
      recordingScope.current = scope;
      consentAcknowledgedAt.current = consentAt;
      audioSessionController.acquire({ owner: 'sales-recording', accountId, sessionId: id });
      acquiredId = id;
      await setAudioModeAsync({ allowsRecording: true, allowsBackgroundRecording: true, shouldPlayInBackground: true, playsInSilentMode: true, interruptionMode: 'doNotMix' });
      await recorder.prepareToRecordAsync({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true, android: { ...RecordingPresets.HIGH_QUALITY.android, maxFileSize: MAX_RECORDING_FILE_BYTES } });
      const startTime = Date.now();
      const fieldSessionId = await getOrCreateFieldSession(accountId, new Date(startTime));
      await saveRecordingSession({ id, accountId, fieldSessionId, createdAt: new Date(startTime).toISOString(), durationMs: 0, localUri: recorder.uri ?? undefined, uploadState: 'recording', processingState: 'recording', attempts: 0, audioScope: scope, consentAcknowledgedAt: consentAt, audioRoute: undefined });
      recordingId.current = id;
      startedAt.current = startTime;
      recordingRef.current = true;
      recorder.record();
      commandGate.current.markRecording();
      segmenter.current.reset();
      setBoundarySuggestion(null);
      setRecording(true);
      onRecordingChange?.(true);
      setAudioRoute('Microphone active');
      if (scope === 'field-consented') void startLocationAssist();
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
    Alert.alert('End this recording?', recordingScope.current === 'field-consented' ? 'Ari will finalize and encrypt the recording. It will stay on this device; field audio is not uploaded or sent to AI.' : 'Ari will finalize and encrypt this synthetic recording. Upload remains subject to backend authorization.', [
      { text: 'Keep recording', style: 'cancel' },
      { text: 'End and save', style: 'destructive', onPress: () => { void stopRef.current(false, undefined, 'confirmed-user'); } },
    ], { cancelable: true });
  }

  function askToStartFieldSession() {
    if (recordingRef.current || finalizing.current) return;
    Alert.alert('Confirm participant consent', 'Confirm that everyone participating has been informed and agreed to this recording, and that your organization permits it. This confirmation is stored with the local recording. Field audio stays encrypted on this device until you separately authorize private upload and AI processing.', [
      { text: 'Go back', style: 'cancel' },
      { text: 'I confirm — start', onPress: () => { void start('field-consented', new Date().toISOString()); } },
    ], { cancelable: true });
  }

  function askToStart() {
    Alert.alert('Choose a recording type', 'Only record after participants have been informed and have agreed, and applicable policy permits recording. Field audio stays encrypted on this device; cloud upload and AI processing are disabled.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Synthetic role-play', onPress: () => { void start('synthetic'); } },
      { text: 'Consented field conversation', onPress: askToStartFieldSession },
    ], { cancelable: true });
  }

  useImperativeHandle(ref, () => ({ requestFieldSession: askToStartFieldSession }));

  const elapsedMs = recording ? Math.max(recorderState.durationMillis ?? 0, Date.now() - startedAt.current) : 0;
  const seconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const elapsed = `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
  if (!visible && !recording) return null;
  return <View style={[styles.wrap, !visible && styles.floating]}>
    {boundarySuggestion ? <View style={styles.boundaryCard}>
      <Text accessibilityLiveRegion="polite" style={styles.note}>{boundarySuggestion.reason === 'movement-and-dwell' ? 'Ari paused after you moved, settled, and the conversation went quiet. Continue this interaction or end and save it.' : 'Ari paused after a long quiet stretch. Continue this interaction or end and save it.'}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Continue the same interaction" onPress={resumeSameInteraction} style={styles.button}><Text style={styles.buttonText}>Same interaction — continue</Text></Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="End and save this interaction" onPress={askToStop} style={[styles.button, styles.recording, styles.boundaryStop]}><Text style={styles.buttonText}>End and save</Text></Pressable>
    </View> : recording ? <Pressable accessibilityRole="button" accessibilityLabel="End and save recording" accessibilityHint="Asks for confirmation before the recording ends" onPress={askToStop} style={[styles.button, styles.recording]}>
      <Text style={styles.buttonText}>End recording · {elapsed}</Text>
    </Pressable> : visible ? <Pressable accessibilityRole="button" onPress={askToStart} style={styles.button}><Text style={styles.buttonText}>Start recording</Text></Pressable> : null}
    {boundarySuggestion ? null : <Text accessibilityLiveRegion="polite" style={styles.note}>{recording ? `Recording is visible in the Android notification · ${audioRoute}` : error ?? (visible ? 'Tap the gold orb to start a consented field session. Synthetic role-play remains available from Start recording.' : '')}</Text>}
  </View>;
});
NativeRecordingControl.displayName = 'NativeRecordingControl';

function useStyles() { const { colors } = useTheme(); return useMemo(() => StyleSheet.create({
  wrap: { width: '100%', alignItems: 'center', marginTop: 8, zIndex: 10 },
  floating: { position: 'absolute', left: 14, right: 14, bottom: 20, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.goldMuted, borderRadius: 20, padding: 12 },
  button: { backgroundColor: colors.buttonBackground, borderColor: colors.goldBorder, borderWidth: 1, borderRadius: 22, minHeight: 46, paddingHorizontal: 22, justifyContent: 'center' },
  recording: { borderColor: '#BA4E4A' },
  buttonText: { color: colors.buttonText, fontWeight: '500', textAlign: 'center' },
  note: { color: colors.muted, marginTop: 6, fontSize: 12, lineHeight: 18, textAlign: 'center', flexShrink: 1, width: '100%', maxWidth: 340 },
  boundaryCard: { width: '100%', maxWidth: 340, alignItems: 'center', gap: 8 },
  boundaryStop: { marginTop: 2 },
}), [colors]); }
