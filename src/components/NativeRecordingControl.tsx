import { useEffect, useRef, useState } from 'react';
import { Alert, AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { colors } from '@/theme/colors';
import { listRecordingSessions, saveRecordingSession, updateRecordingSession } from '@/persistence/database';
import * as FileSystem from 'expo-file-system/legacy';
import { loadVoicePreference } from '@/onboarding/voicePreferences';
import { assertLocalQueueCapacity, deleteQueuedAudio, storeEncryptedRecording } from '@/services/secureAudioQueue';

const MAX_RECORDING_DURATION_MS = 10 * 60_000;

export function NativeRecordingControl({ accountId, onLevel, onSaved }: { accountId: string; onLevel: (level: number) => void; onSaved: () => void }) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef<number>(0);
  const recordingId = useRef<string | null>(null);
  const recordingRef = useRef(false);
  const stopRef = useRef<(interrupted?: boolean) => Promise<void>>(async () => {});
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const recorderState = useAudioRecorderState(recorder, 120);
  useEffect(() => { const db = recorderState.metering ?? -160; onLevel(Math.max(0, Math.min(1, (db + 60) / 60))); }, [recorderState.metering]);
  useEffect(() => { if (recording && (recorderState.durationMillis ?? 0) >= MAX_RECORDING_DURATION_MS) void stopRef.current(false); }, [recording, recorderState.durationMillis]);

  async function stop(interrupted = false) {
    if (!recordingRef.current && !recorder.isRecording) return;
    recordingRef.current = false;
    try {
      await recorder.stop();
      const sourceUri = recorder.uri;
      if (!sourceUri) throw new Error('The recording file was not finalized.');
      const now = Date.now();
      const id = recordingId.current;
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
      const durationMs = Math.max(0, now - startedAt.current);
      await saveRecordingSession({ id, accountId, createdAt: existing?.createdAt ?? new Date(startedAt.current).toISOString(), endedAt: new Date(now).toISOString(), durationMs, localUri: uri, uploadState: encryptionError ? 'encryption_error' : 'pending', processingState: interrupted ? 'interrupted' : 'queued', attempts: 0, lastError: cleanupError ? 'Audio encryption failed and plaintext cleanup could not be confirmed. Keep the device private and contact support.' : encryptionError ?? (interrupted ? 'Audio session was interrupted; the local recording is preserved.' : undefined), voiceId: voice.voiceId, voiceSpeed: voice.speed, audioScope: 'synthetic' });
      if (encryptionError) Alert.alert('Recording not uploaded', cleanupError ? 'A plaintext temporary file may remain in app storage. Keep the device private while Ari attempts cleanup.' : 'Ari removed the unencrypted temporary file. The recording details remain visible, but the audio could not be recovered securely.');
      recordingId.current = null;
      onSaved();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save recording.');
      if (recordingId.current) await updateRecordingSession(recordingId.current, accountId, { uploadState: 'finalize_error', processingState: 'interrupted', lastError: 'Recording finalization was interrupted. Ari will attempt recovery on next launch.' }).catch(() => {});
    }
    finally { recordingRef.current = false; setRecording(false); onLevel(0); void setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true }); }
  }

  stopRef.current = stop;
  useEffect(() => {
    const sub = AppState.addEventListener('change', state => { if (state !== 'active' && recordingRef.current) void stopRef.current(true); });
    return () => { sub.remove(); if (recordingRef.current) void stopRef.current(true); };
  }, []);

  async function toggle() {
    setError(null);
    if (recording) { await stop(); return; }
    Alert.alert('Synthetic recording only', 'Record a role-play or other synthetic test conversation. Customer conversations are not enabled for cloud processing.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Start synthetic recording', onPress: () => { void start(); } },
    ]);
  }

  async function start() {
    setError(null);
    try {
      const queuedSessions = await listRecordingSessions(accountId);
      await assertLocalQueueCapacity(queuedSessions.map(session => session.localUri));
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error('Microphone permission is required to record.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      const id = `rec_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const start = Date.now();
      await saveRecordingSession({ id, accountId, createdAt: new Date(start).toISOString(), durationMs: 0, localUri: recorder.uri ?? undefined, uploadState: 'recording', processingState: 'recording', attempts: 0, lastError: undefined, audioScope: 'synthetic' });
      recordingId.current = id; startedAt.current = start;
      recorder.record(); recordingRef.current = true; setRecording(true);
      await updateRecordingSession(id, accountId, { localUri: recorder.uri ?? undefined });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Recording could not start.');
      if (recordingId.current && !recordingRef.current) await updateRecordingSession(recordingId.current, accountId, { uploadState: 'start_failed', processingState: 'failed', lastError: 'Recording did not start. No upload was attempted.' }).catch(() => {});
    }
  }

  const elapsedMs = recording ? recorderState.durationMillis ?? Date.now() - startedAt.current : 0;
  const elapsedSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const elapsed = `${Math.floor(elapsedSeconds / 60).toString().padStart(2, '0')}:${(elapsedSeconds % 60).toString().padStart(2, '0')}`;
  return <View style={styles.wrap}><Pressable accessibilityRole="button" accessibilityState={{ selected: recording }} onPress={() => void toggle()} style={[styles.button, recording && styles.recording]}><Text style={styles.buttonText}>{recording ? 'Stop recording' : 'Start synthetic recording'}</Text></Pressable><Text accessibilityLiveRegion="polite" style={styles.note}>{recording ? `Synthetic recording · microphone active · ${elapsed}` : error ?? 'Customer recording and processing are not enabled'}</Text></View>;
}
const styles = StyleSheet.create({ wrap: { alignItems: 'center', marginTop: 8 }, button: { backgroundColor: colors.gold, borderRadius: 22, minHeight: 46, paddingHorizontal: 22, justifyContent: 'center' }, recording: { backgroundColor: '#8F302D' }, buttonText: { color: colors.black, fontWeight: '700' }, note: { color: colors.muted, marginTop: 6, fontSize: 11, textAlign: 'center' } });
