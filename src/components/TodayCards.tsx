import { useMemo, useRef, useState } from 'react';
import { Animated, Modal, PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type TodayCardKind, useTheme } from '@/preferences/AppearanceContext';

export const todayCardLabels: Record<TodayCardKind, string> = {
  calendar: 'Upcoming calendar event',
  manager: 'Manager messages',
  intel: 'Industry articles',
  payout: 'Commission payout',
};

const examples = [
  { id: 'calendar', icon: 'calendar-outline', type: 'Calendar', title: '2:00 PM · Territory check-in', detail: 'An example upcoming appointment. Field could surface the next relevant event once a calendar source is authorized.' },
  { id: 'manager', icon: 'chatbubble-outline', type: 'Manager message', title: 'Review this week’s priorities', detail: 'An example team update. A connected workspace could surface authorized manager messages here.' },
  { id: 'intel', icon: 'newspaper-outline', type: 'Industry briefing', title: 'Explaining Wi-Fi coverage on a sales call', detail: 'A sample for field sales representatives. Ask where devices are used and where the signal drops before discussing equipment. Live articles will include their publisher and publication date.' },
  { id: 'payout', icon: 'wallet-outline', type: 'Commission payout', title: 'QuickBooks disconnected', detail: 'An authorized QuickBooks connection and a verified match to your payout record are required to show a commission amount or payment status.' },
] as const;

type Card = typeof examples[number];

function Notification({ card, onOpen, onDismiss }: { card: Card; onOpen: () => void; onDismiss: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const offset = useRef(new Animated.Value(0)).current;
  const dismissing = useRef(false);
  const gestures = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.4,
    onPanResponderMove: (_, { dx }) => offset.setValue(dx),
    onPanResponderRelease: (_, { dx, vx }) => {
      if (dismissing.current) return;
      if (Math.abs(dx) >= 70 || (Math.abs(dx) >= 24 && Math.abs(vx) > 0.7)) {
        dismissing.current = true;
        Animated.timing(offset, { toValue: Math.sign(dx) * 600, duration: 160, useNativeDriver: true })
          .start(({ finished }) => { dismissing.current = false; if (finished) { offset.setValue(0); onDismiss(); } });
      } else {
        Animated.spring(offset, { toValue: 0, useNativeDriver: true }).start();
      }
    },
    onPanResponderTerminate: () => Animated.spring(offset, { toValue: 0, useNativeDriver: true }).start(),
  }), [offset, onDismiss]);

  return (
    <Animated.View style={[styles.card, { transform: [{ translateX: offset }] }]} {...gestures.panHandlers}>
      <Pressable onPress={onOpen} accessibilityRole="button" style={styles.content}>
        <Ionicons name={card.icon} size={18} color={colors.goldBright} />
        <View style={styles.description}>
          <Text style={styles.eyebrow}>{card.id === 'payout' ? card.type : `Sample · ${card.type}`}</Text>
          <Text style={styles.title}>{card.title}</Text>
        </View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={`Dismiss ${card.type}`} onPress={onDismiss} style={styles.close}>
        <Ionicons name="close" size={19} color={colors.muted} />
      </Pressable>
    </Animated.View>
  );
}

export function TodayCards({ enabled, dismissed, onDismiss }: { enabled: TodayCardKind[]; dismissed: TodayCardKind[]; onDismiss: (kind: TodayCardKind) => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [selected, setSelected] = useState<Card | null>(null);
  const insets = useSafeAreaInsets();
  const available = examples.filter(({ id }) => enabled.includes(id) && !dismissed.includes(id));
  const top = available[0];
  if (!top) return null;

  return (
    <View style={styles.region}>
      <Notification key={top.id} card={top} onOpen={() => setSelected(top)} onDismiss={() => onDismiss(top.id)} />
      {available.length > 1 && <Text style={styles.count}>{available.length - 1} more · swipe to dismiss</Text>}
      <Modal visible={selected !== null} animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={[styles.detail, { paddingTop: insets.top + 20 }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close card" onPress={() => setSelected(null)} style={styles.close}>
            <Ionicons name="arrow-back" size={24} color={colors.cream} />
          </Pressable>
          <Text style={styles.eyebrow}>{selected?.id === 'payout' ? selected.type : `Sample · ${selected?.type}`}</Text>
          <Text accessibilityRole="header" style={styles.headline}>{selected?.title}</Text>
          <Text style={styles.body}>{selected?.detail}</Text>
        </View>
      </Modal>
    </View>
  );
}

function useStyles() { const { colors } = useTheme(); return useMemo(() => StyleSheet.create({
  region: { paddingHorizontal: 20, paddingBottom: 10, overflow: 'hidden' },
  card: { minHeight: 68, borderRadius: 16, borderColor: colors.line, borderWidth: 1, backgroundColor: colors.panel, flexDirection: 'row', alignItems: 'center' },
  content: { flex: 1, minHeight: 64, flexDirection: 'row', alignItems: 'center', padding: 12, gap: 10 },
  description: { flex: 1 },
  eyebrow: { color: colors.goldBright, fontSize: 11, fontWeight: '600' },
  title: { color: colors.cream, fontSize: 14, fontWeight: '600', marginTop: 4 },
  count: { color: colors.muted, fontSize: 12, textAlign: 'center', marginTop: 6 },
  detail: { flex: 1, backgroundColor: colors.black, paddingHorizontal: 22, gap: 14 },
  close: { minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'center' },
  headline: { color: colors.cream, fontSize: 24, fontWeight: '600' },
  body: { color: colors.muted, fontSize: 16, lineHeight: 24 },
}), [colors]); }
