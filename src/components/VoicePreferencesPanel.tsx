import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { curatedAriVoices, defaultVoicePreference, loadVoicePreference, saveVoicePreference, type VoicePreference } from '@/onboarding/voicePreferences';
import { getVoiceCatalog, getVoicePreview } from '@/services/ariApi';
import { useTheme } from '@/preferences/AppearanceContext';
import { useAudioPlayback, useAudioPlaybackOwner } from '@/audio/AudioPlaybackProvider';

export function VoicePreferencesPanel({ accountId, compact = false }: { accountId: string; compact?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [preference, setPreference] = useState<VoicePreference>(defaultVoicePreference);
  const [availability, setAvailability] = useState<Record<string, boolean>>({ 'SAz9YHcvj6GT2YYXdXww': true });
  const [message, setMessage] = useState('River is the verified development voice. Sia remains the intended production default.');
  const [previewBusy, setPreviewBusy] = useState(false);
  const playback = useAudioPlayback();
  const playbackOwner = `voice-preview:${accountId}`;
  const previewPlaying = useAudioPlaybackOwner(playbackOwner);
  const mounted = useRef(true);
  const previewRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true;
    mounted.current = true;
    void loadVoicePreference(accountId).then(value => { if (active) setPreference(value); });
    void getVoiceCatalog(accountId).then(voices => { if (active) setAvailability(Object.fromEntries(voices.map(voice => [voice.id, voice.available]))); }).catch(() => {});
    return () => {
      active = false;
      mounted.current = false;
      previewRequest.current?.abort();
      playback.pause(playbackOwner);
    };
  }, [accountId, playback, playbackOwner]);
  async function choose(voiceId: VoicePreference['voiceId']) {
    playback.pause(playbackOwner);
    const next = await saveVoicePreference(accountId, { ...preference, voiceId });
    if (mounted.current) setPreference(next);
  }
  async function setSpeed(speed: number) {
    playback.pause(playbackOwner);
    const next = await saveVoicePreference(accountId, { ...preference, speed });
    if (mounted.current) setPreference(next);
  }
  async function preview(voiceId: string) {
    if (previewBusy) return;
    if (playback.getOwner() === playbackOwner) { playback.pause(playbackOwner); setMessage('Preview paused.'); return; }
    previewRequest.current?.abort();
    const controller = new AbortController();
    previewRequest.current = controller;
    setPreviewBusy(true);
    try {
      const result = await getVoicePreview(accountId, voiceId, preference.speed, controller.signal);
      if (!mounted.current || controller.signal.aborted) return;
      const started = await playback.playAfter(playbackOwner, async () => result.url);
      if (started && mounted.current && !controller.signal.aborted) setMessage(result.cached ? 'Playing cached preview.' : 'Playing a new preview, cached securely for reuse.');
    } catch (cause) {
      if (mounted.current && !controller.signal.aborted) setMessage(cause instanceof Error ? cause.message : 'Voice preview could not play.');
    } finally {
      if (mounted.current && previewRequest.current === controller) setPreviewBusy(false);
    }
  }
  return <View>
    {!compact && <Text style={styles.caption}>Voice changes presentation only. It does not change Ari’s name, memory, permissions, or intelligence.</Text>}
    {curatedAriVoices.map(voice => {
      const available = availability[voice.id] === true;
      const selected = preference.voiceId === voice.id;
      return <View key={voice.id} style={styles.row}>
        <Pressable accessibilityRole="radio" accessibilityState={{ selected, disabled: !available }} disabled={!available} onPress={() => void choose(voice.id)} style={styles.voice}>
          <Text style={[styles.name, selected && styles.selected]}>{voice.name}{voice.intendedDefault ? ' · Intended default' : ''}</Text>
          <Text style={styles.caption}>{voice.role} · {available ? 'Available' : 'Not enabled on this backend'}</Text>
        </Pressable>
        <View style={styles.actions}>
          {selected && <Text style={styles.selected}>Selected</Text>}
          {available && <Pressable accessibilityRole="button" accessibilityLabel={previewPlaying ? 'Pause voice preview' : `Preview ${voice.name}`} disabled={previewBusy} onPress={() => void preview(voice.id)} style={styles.preview}><Text style={styles.previewText}>{previewBusy ? '…' : previewPlaying ? 'Pause' : 'Preview'}</Text></Pressable>}
        </View>
      </View>;
    })}
    <View style={styles.row}><Text style={styles.name}>Speaking speed</Text><View style={styles.speed}><Pressable accessibilityLabel="Decrease voice speed" onPress={() => void setSpeed(Math.max(.7, Math.round((preference.speed - .1) * 10) / 10))}><Text style={styles.speedButton}>−</Text></Pressable><Text style={styles.name}>{preference.speed.toFixed(1)}×</Text><Pressable accessibilityLabel="Increase voice speed" onPress={() => void setSpeed(Math.min(1.2, Math.round((preference.speed + .1) * 10) / 10))}><Text style={styles.speedButton}>＋</Text></Pressable></View></View>
    <Text accessibilityLiveRegion="polite" style={styles.caption}>{message}</Text>
  </View>;
}
function useStyles() { const { colors } = useTheme(); return useMemo(() => StyleSheet.create({ row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.line }, voice: { flex: 1, paddingVertical: 10 }, actions: { flexDirection: 'row', alignItems: 'center', gap: 8 }, name: { color: colors.cream, fontSize: 14, fontWeight: '500' }, caption: { color: colors.muted, fontSize: 12, lineHeight: 18, marginTop: 4 }, selected: { color: colors.gold, fontSize: 12, fontWeight: '600' }, speed: { flexDirection: 'row', alignItems: 'center', gap: 18 }, speedButton: { color: colors.gold, fontSize: 24, paddingHorizontal: 8 }, preview: { paddingVertical: 7, paddingHorizontal: 10, borderWidth: 1, borderColor: colors.goldMuted, backgroundColor: colors.buttonBackground, borderRadius: 16 }, previewText: { color: colors.buttonText, fontSize: 12, fontWeight: '500' } }), [colors]); }
