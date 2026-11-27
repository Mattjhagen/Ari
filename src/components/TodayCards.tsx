import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@/theme/colors';

const examples = [
  { icon: 'calendar-outline', type: 'Calendar', title: '2:00 PM · Territory check-in', detail: 'An example upcoming appointment. Field could surface the next relevant event once a calendar source is authorized.' },
  { icon: 'chatbubble-outline', type: 'Manager message', title: 'Review this week’s priorities', detail: 'An example team update. A connected workspace could surface authorized manager messages here.' },
  { icon: 'newspaper-outline', type: 'Industry briefing', title: 'Explaining Wi-Fi coverage on a sales call', detail: 'A sample for field sales representatives. Ask where devices are used and where the signal drops before discussing equipment. Live articles will include their publisher and publication date.' },
] as const;

export function TodayCards() {
  const [selected, setSelected] = useState<(typeof examples)[number] | null>(null);
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.region}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {examples.map((item) => (
          <Pressable key={item.type} accessibilityRole="button" onPress={() => setSelected(item)} style={styles.card}>
            <Ionicons name={item.icon} size={18} color={colors.goldBright} />
            <View style={styles.description}>
              <Text style={styles.eyebrow}>Sample · {item.type}</Text>
              <Text style={styles.title}>{item.title}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      <Modal visible={selected !== null} animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={[styles.detail, { paddingTop: insets.top + 20 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close card" onPress={() => setSelected(null)} style={styles.close}>
            <Ionicons name="arrow-back" size={24} color={colors.cream} />
          </Pressable>
          <Text style={styles.eyebrow}>Sample · {selected?.type}</Text>
          <Text accessibilityRole="header" style={styles.headline}>{selected?.title}</Text>
          <Text style={styles.body}>{selected?.detail}</Text>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  region: { paddingBottom: 10 },
  row: { paddingHorizontal: 20, gap: 10 },
  card: { width: 245, minHeight: 64, padding: 12, borderRadius: 16, borderColor: colors.line, borderWidth: 1, backgroundColor: colors.panel, flexDirection: 'row', alignItems: 'center', gap: 10 },
  description: { flex: 1 },
  eyebrow: { color: colors.goldBright, fontSize: 11, fontWeight: '600' },
  title: { color: colors.cream, fontSize: 14, fontWeight: '600', marginTop: 4 },
  detail: { flex: 1, backgroundColor: colors.black, paddingHorizontal: 22, gap: 14 },
  close: { minHeight: 48, minWidth: 48, alignSelf: 'flex-start', justifyContent: 'center' },
  headline: { color: colors.cream, fontSize: 24, fontWeight: '600' },
  body: { color: colors.muted, fontSize: 16, lineHeight: 24 },
});
