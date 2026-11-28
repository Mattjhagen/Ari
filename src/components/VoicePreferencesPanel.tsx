import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { curatedAriVoices, defaultVoicePreference, loadVoicePreference, saveVoicePreference, type VoicePreference } from '@/onboarding/voicePreferences';
import { colors } from '@/theme/colors';

export function VoicePreferencesPanel({ accountId }: { accountId: string }) {
  const [preference, setPreference] = useState<VoicePreference>(defaultVoicePreference);
  useEffect(() => { let active = true; void loadVoicePreference(accountId).then(value => { if (active) setPreference(value); }); return () => { active = false; }; }, [accountId]);
  async function choose(voiceId: VoicePreference['voiceId']) {
    const next = await saveVoicePreference(accountId, { ...preference, voiceId }); setPreference(next);
  }
  async function setSpeed(speed: number) {
    const next = await saveVoicePreference(accountId, { ...preference, speed }); setPreference(next);
  }
  return <View>
    <Text style={styles.caption}>Voice is a presentation preference. It does not change Ari’s name, memory, access, or intelligence. Sia remains the intended production default.</Text>
    {curatedAriVoices.map(voice => {
      const available = voice.id === 'SAz9YHcvj6GT2YYXdXww';
      const selected = preference.voiceId === voice.id;
      return <View key={voice.id} style={styles.row}>
        <Pressable accessibilityRole="radio" accessibilityState={{ selected, disabled: !available }} disabled={!available} onPress={() => void choose(voice.id)} style={styles.voice}>
          <Text style={[styles.name, selected && styles.selected]}>{voice.name}{voice.intendedDefault ? ' · Intended default' : ''}</Text>
          <Text style={styles.caption}>{voice.role} · {available ? 'Available for development preview' : 'Unavailable on current free API access'}</Text>
        </Pressable>
        {selected && <Text style={styles.selected}>Selected</Text>}
      </View>;
    })}
    <View style={styles.row}><Text style={styles.name}>Speaking speed</Text><View style={styles.speed}><Pressable accessibilityLabel="Decrease voice speed" onPress={() => void setSpeed(Math.max(.7, Math.round((preference.speed - .1) * 10) / 10))}><Text style={styles.speedButton}>−</Text></Pressable><Text style={styles.name}>{preference.speed.toFixed(1)}×</Text><Pressable accessibilityLabel="Increase voice speed" onPress={() => void setSpeed(Math.min(1.2, Math.round((preference.speed + .1) * 10) / 10))}><Text style={styles.speedButton}>＋</Text></Pressable></View></View>
    <Text style={styles.caption}>Previews require the Ari backend. This screen does not call ElevenLabs directly.</Text>
  </View>;
}
const styles = StyleSheet.create({ row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.line }, voice: { flex: 1, paddingVertical: 10 }, name: { color: colors.cream, fontSize: 14, fontWeight: '600' }, caption: { color: colors.muted, fontSize: 11, lineHeight: 16, marginTop: 4 }, selected: { color: colors.gold, fontSize: 12, fontWeight: '700' }, speed: { flexDirection: 'row', alignItems: 'center', gap: 18 }, speedButton: { color: colors.gold, fontSize: 24, paddingHorizontal: 8 } });
