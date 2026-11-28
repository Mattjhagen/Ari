import { useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState } from 'expo-audio';
import { colors } from '@/theme/colors';
import { saveRecordingSession } from '@/persistence/database';

export function NativeRecordingControl({ accountId, onLevel, onSaved }: { accountId: string; onLevel: (level: number) => void; onSaved: () => void }) {
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef<number>(0);
  const recordingRef = useRef(false);
  const stopRef = useRef<(interrupted?: boolean) => Promise<void>>(async () => {});
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY, isMeteringEnabled: true });
  const recorderState = useAudioRecorderState(recorder, 120);
  useEffect(() => { const db = recorderState.metering ?? -160; onLevel(Math.max(0, Math.min(1, (db + 60) / 60))); }, [recorderState.metering]);

  async function stop(interrupted = false) {
    if (!recordingRef.current && !recorder.isRecording) return;
    recordingRef.current = false;
    try {
      await recorder.stop();
      const uri = recorder.uri;
      if (!uri) throw new Error('The recording file was not finalized.');
      const now = Date.now();
      await saveRecordingSession({ id: `rec_${now}_${Math.random().toString(36).slice(2, 8)}`, accountId, createdAt: new Date(startedAt.current).toISOString(), endedAt: new Date(now).toISOString(), durationMs: now - startedAt.current, localUri: uri, uploadState: 'pending', processingState: interrupted ? 'interrupted' : 'queued', attempts: 0, lastError: interrupted ? 'Audio session was interrupted.' : undefined });
      onSaved();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save recording.'); }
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
    try {
      const permission = await requestRecordingPermissionsAsync();
      if (!permission.granted) throw new Error('Microphone permission is required to record.');
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record(); startedAt.current = Date.now(); recordingRef.current = true; setRecording(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Recording could not start.'); }
  }

  const elapsedMs = recording ? recorderState.durationMillis ?? Date.now() - startedAt.current : 0;
  const elapsedSeconds = Math.max(0, Math.floor(elapsedMs / 1000));
  const elapsed = `${Math.floor(elapsedSeconds / 60).toString().padStart(2, '0')}:${(elapsedSeconds % 60).toString().padStart(2, '0')}`;
  return <View style={styles.wrap}><Pressable accessibilityRole="button" accessibilityState={{ selected: recording }} onPress={() => void toggle()} style={[styles.button, recording && styles.recording]}><Text style={styles.buttonText}>{recording ? 'Stop recording' : 'Start recording'}</Text></Pressable><Text accessibilityLiveRegion="polite" style={styles.note}>{recording ? `Recording · microphone active · ${elapsed}` : error ?? 'Tap to record a synthetic or consented interaction'}</Text></View>;
}
const styles = StyleSheet.create({ wrap: { alignItems: 'center', marginTop: 8 }, button: { backgroundColor: colors.gold, borderRadius: 22, minHeight: 46, paddingHorizontal: 22, justifyContent: 'center' }, recording: { backgroundColor: '#8F302D' }, buttonText: { color: colors.black, fontWeight: '700' }, note: { color: colors.muted, marginTop: 6, fontSize: 11, textAlign: 'center' } });
