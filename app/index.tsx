import { useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBootstrap } from '@/bootstrap/useBootstrap';
import { colors } from '@/theme/colors';
import { recordActivity } from '@/sync/outbox';
import { listActivity } from '@/persistence/database';
import { ParticleOrb } from '@/components/effects/ParticleOrb';
import { useAppearance } from '@/preferences/AppearanceContext';

type Tab = 'Today' | 'Activity' | 'Coaching' | 'Settings';
const logo = require('../assets/branding/Pulse_app_logo.jpeg');

function BootstrapScreen({ state, error, onRetry }: { state: string; error?: string | null; onRetry: () => void }) {
  const copy: Record<string, [string, string]> = {
    initializing: ['Waking Field', 'Preparing your local workspace'],
    migrating_database: ['Setting the foundation', 'Applying a safe local schema'],
    restoring_session: ['Restoring your workspace', 'Checking the secure device session'],
    recoverable_error: ['Field needs a second pass', error ?? 'Local startup did not complete'],
  };
  const [title, subtitle] = copy[state] ?? ['Field', 'Ready when you are'];
  return <View style={styles.center}><Image source={logo} style={styles.authLogo} /><ParticleOrb size={150} /><Text style={styles.eyebrow}>MMG FIELD</Text><Text style={styles.title}>{title}</Text><Text style={styles.subtitle}>{subtitle}</Text>{state === 'recoverable_error' && <Pressable style={styles.primaryButton} onPress={onRetry}><Text style={styles.primaryButtonText}>Try again</Text></Pressable>}</View>;
}

function SignedOut({ onSignIn }: { onSignIn: () => void }) {
  return <View style={styles.center}><Image source={logo} style={styles.authLogo} /><Text style={styles.eyebrow}>MMG FIELD</Text><Text style={styles.title}>Listen. Understand. Act.</Text><Text style={styles.subtitle}>A local-first workspace for the moments that move a sale forward.</Text><Pressable style={styles.primaryButton} onPress={onSignIn}><Text style={styles.primaryButtonText}>Enter development workspace</Text></Pressable><Text style={styles.caption}>Local development workspace · no network or paid service required.</Text></View>;
}

export default function Home() {
  const { state, profile, error, retry, signInDemo, signOut } = useBootstrap();
  const [tab, setTab] = useState<Tab>('Today');
  const [saved, setSaved] = useState(false);
  const [activities, setActivities] = useState<Array<{ id: string; type: string; payload: Record<string, unknown>; createdAt: string; syncState: string }>>([]);
  const insets = useSafeAreaInsets();
  const { preferences, update, error: appearanceError } = useAppearance();
  const isReady = state === 'authenticated' || state === 'offline_limited';
  const offline = state === 'offline_limited';
  const heading = useMemo(() => ({ Today: 'Your field rhythm', Activity: 'Activity stream', Coaching: 'Coach’s corner', Settings: 'Workspace settings' }[tab]), [tab]);

  useEffect(() => {
    if (tab !== 'Activity' || !profile) return;
    void listActivity(profile.accountId).then(setActivities);
  }, [tab, profile, saved]);

  if (state === 'signed_out') return <SignedOut onSignIn={signInDemo} />;
  if (!isReady) return <BootstrapScreen state={state} error={error} onRetry={retry} />;

  async function saveSample() {
    if (!profile) return;
    await recordActivity(profile.accountId, 'follow_up_requested');
    if (preferences.haptics) void Haptics.selectionAsync();
    setSaved(true);
  }
  function selectTab(next: Tab) {
    if (preferences.haptics) void Haptics.selectionAsync();
    setTab(next);
  }

  return <View style={styles.screen}>
    <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 138 + insets.bottom }]} showsVerticalScrollIndicator={false}>
      <View style={styles.topRow}><View style={styles.headerIdentity}><Image source={logo} style={styles.headerLogo} /><View style={styles.headerCopy}><Text style={styles.eyebrow}>MMG FIELD</Text><Text adjustsFontSizeToFit minimumFontScale={0.78} numberOfLines={1} style={styles.heading}>{heading}</Text></View></View><View style={styles.statusPill}><View style={styles.statusDot} /><Text allowFontScaling={false} numberOfLines={1} style={styles.statusText}>{offline ? 'Offline ready' : 'Local ready'}</Text></View></View>
      {tab === 'Today' && <>
        <View style={styles.todayHero}><View><Text style={styles.kicker}>TUESDAY · FIELD NOTE</Text><Text style={styles.heroTitle}>Make the next conversation easier.</Text><Text style={styles.heroBody}>Your workspace is ready for the next useful moment.</Text></View><View style={styles.orbStage}><ParticleOrb state="idle" size={190} /><Text style={styles.orbStatus}>INTELLIGENCE · IDLE</Text></View></View>
        <View style={styles.metrics}><Metric label="Doors" value="12" delta="+4 today" /><Metric label="Leads" value="03" delta="1 needs review" /><Metric label="Next" value="6:00" delta="Callback" /></View>
        <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>Next best action</Text><Text style={styles.goldText}>Local demo</Text></View>
        <View style={styles.card}><View style={styles.cardIcon}><Ionicons name="sparkles-outline" size={20} color={colors.goldBright} /></View><View style={{ flex: 1 }}><Text style={styles.cardTitle}>Log the conversation while it is clear</Text><Text style={styles.cardBody}>A small note now becomes a better follow-up later.</Text></View><Pressable onPress={saveSample} style={styles.cardAction}><Ionicons name={saved ? 'checkmark' : 'arrow-forward'} size={18} color={colors.black} /></Pressable></View>
        <Text style={styles.caption}>{saved ? 'Saved to the local outbox · safe to sync later.' : 'Nothing leaves this device in the development build.'}</Text>
      </>}
      {tab === 'Activity' && <Panel title="Recent activity"><Text style={styles.cardBody}>Persisted on this device first. Remote sync is intentionally disabled in Phase 1.5.</Text><View style={styles.timeline}>{activities.length === 0 ? <Timeline title="No local events yet" detail="Use Today to save a sample activity." /> : activities.map((activity) => <Timeline key={activity.id} title={activity.type === 'activity.created' ? 'Activity captured' : humanizeDisposition(activity.type)} detail={`${humanizeDisposition(String(activity.payload.disposition ?? 'event'))} · ${humanizeSyncState(activity.syncState)} · ${formatActivityDate(activity.createdAt)}`} />)}</View></Panel>}
      {tab === 'Coaching' && <Panel title="A quieter kind of coaching"><Text style={styles.cardBody}>No coaching has been generated yet. These spaces will fill from authorized conversation evidence.</Text><EmptySection title="Latest coaching insight" /><EmptySection title="Today’s strengths" /><EmptySection title="Improvement opportunities" /><EmptySection title="Objection-handling practice" /><EmptySection title="Periodic debriefing" /><EmptySection title="End-of-day review" /><EmptySection title="Coaching history" /></Panel>}
      {tab === 'Settings' && <><Panel title="Account"><Text style={styles.cardBody}>Signed in as {profile?.displayName}. {offline ? 'Offline-limited' : 'Local'} mode.</Text><Pressable style={styles.secondaryButton} onPress={signOut}><Text style={styles.secondaryButtonText}>Sign out</Text></Pressable></Panel><Panel title="Appearance"><SettingRow label="Ambient particles" value={preferences.ambientParticles} onChange={(value) => { void update({ ambientParticles: value }); }} /><SettingRow label="Motion-reactive effects" value={preferences.motionReactive} onChange={(value) => { void update({ motionReactive: value }); }} /><SettingRow label="Reduced motion" value={preferences.reducedMotion} onChange={(value) => { void update({ reducedMotion: value }); }} /><SettingRow label="Haptic feedback" value={preferences.haptics} onChange={(value) => { void update({ haptics: value }); }} /><IntensityRow value={preferences.particleIntensity} onChange={(value) => { void update({ particleIntensity: value }); }} />{appearanceError && <Text style={styles.errorText}>{appearanceError}</Text>}</Panel><Panel title="Privacy and application"><Text style={styles.cardBody}>Microphone, location and recording are not enabled in Phase 1.5.</Text><Text style={styles.cardBody}>MMG Field Dev · version 0.1.0 · local build</Text></Panel></>}
    </ScrollView>
    <View style={[styles.dock, { bottom: Math.max(insets.bottom, 8) }]}>{(['Today', 'Activity', 'Coaching', 'Settings'] as Tab[]).map((item) => <Pressable key={item} accessibilityRole="tab" accessibilityLabel={item} accessibilityState={{ selected: tab === item }} onPress={() => selectTab(item)} style={[styles.navItem, tab === item && styles.navItemActive]}><Ionicons name={({ Today: 'home-outline', Activity: 'pulse-outline', Coaching: 'bulb-outline', Settings: 'settings-outline' } as const)[item] as keyof typeof Ionicons.glyphMap} size={20} color={tab === item ? colors.goldBright : colors.muted} /><Text adjustsFontSizeToFit minimumFontScale={0.78} numberOfLines={1} style={[styles.navLabel, tab === item && styles.navLabelActive]}>{item}</Text></Pressable>)}</View>
  </View>;
}

function humanizeDisposition(value: string) { return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function humanizeSyncState(value: string) { return ({ pending: 'Waiting to sync', acknowledged: 'Saved locally', uploading: 'Syncing' }[value] ?? humanizeDisposition(value)); }
function formatActivityDate(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
function Metric({ label, value, delta }: { label: string; value: string; delta: string }) { return <View style={styles.metric}><Text style={styles.metricValue}>{value}</Text><Text style={styles.metricLabel}>{label}</Text><Text style={styles.metricDelta}>{delta}</Text></View>; }
function Panel({ title, children }: { title: string; children: React.ReactNode }) { return <View style={styles.panel}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>; }
function Timeline({ title, detail }: { title: string; detail: string }) { return <View style={styles.timelineRow}><View style={styles.timelineDot} /><View style={styles.timelineCopy}><Text numberOfLines={1} style={styles.cardTitle}>{title}</Text><Text numberOfLines={2} style={styles.cardBody}>{detail}</Text></View></View>; }
function EmptySection({ title }: { title: string }) { return <View style={styles.emptySection}><Text style={styles.subsection}>{title}</Text><Text style={styles.emptyText}>Available when authorized evidence is present.</Text></View>; }
function SettingRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) { return <View style={styles.settingRow}><Text style={styles.cardTitle}>{label}</Text><Switch accessibilityLabel={label} accessibilityRole="switch" value={value} onValueChange={onChange} trackColor={{ false: colors.line, true: colors.goldMuted }} thumbColor={value ? colors.cream : colors.muted} /></View>; }
function IntensityRow({ value, onChange }: { value: 'low' | 'medium' | 'high'; onChange: (value: 'low' | 'medium' | 'high') => void }) { const next = value === 'low' ? 'medium' : value === 'medium' ? 'high' : 'low'; return <Pressable accessibilityRole="button" accessibilityLabel={`Particle intensity ${value}. Change to ${next}`} onPress={() => onChange(next)} style={styles.settingRow}><Text style={styles.cardTitle}>Particle intensity</Text><Text style={styles.goldText}>{humanizeDisposition(value)}</Text></Pressable>; }

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: 'transparent' }, content: { padding: 20, paddingTop: 58 }, center: { flex: 1, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center', padding: 30 }, authLogo: { width: 116, height: 116, borderRadius: 30, marginBottom: 18 }, eyebrow: { color: colors.gold, fontSize: 11, letterSpacing: 2.4, fontWeight: '700' }, title: { color: colors.cream, fontSize: 30, lineHeight: 36, textAlign: 'center', fontWeight: '600', marginTop: 14 }, subtitle: { color: colors.muted, fontSize: 15, lineHeight: 23, textAlign: 'center', marginTop: 12, maxWidth: 310 }, heading: { color: colors.cream, fontSize: 23, fontWeight: '600', marginTop: 6 }, headerIdentity: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 }, headerCopy: { flexShrink: 1, minWidth: 0 }, headerLogo: { width: 34, height: 34, borderRadius: 10 }, topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }, statusPill: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 10 }, statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success, marginRight: 6 }, statusText: { color: colors.muted, fontSize: 10 }, todayHero: { borderWidth: 1, borderColor: colors.line, backgroundColor: 'rgba(17,16,14,.83)', borderRadius: 26, padding: 18, marginTop: 24, minHeight: 340, overflow: 'hidden' }, kicker: { color: colors.gold, letterSpacing: 1.8, fontSize: 10, fontWeight: '700' }, heroTitle: { color: colors.cream, fontSize: 25, lineHeight: 31, fontWeight: '600', marginTop: 14, maxWidth: 235 }, heroBody: { color: colors.muted, fontSize: 14, lineHeight: 21, marginTop: 10, maxWidth: 235 }, orbStage: { alignItems: 'center', justifyContent: 'center', marginTop: 2 }, orbStatus: { color: colors.goldMuted, fontSize: 9, letterSpacing: 1.7, marginTop: -4 }, primaryButton: { backgroundColor: colors.gold, paddingVertical: 14, paddingHorizontal: 19, borderRadius: 24, marginTop: 25 }, primaryButtonText: { color: colors.black, fontWeight: '700', fontSize: 14 }, caption: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 16 }, metrics: { flexDirection: 'row', gap: 9, marginTop: 14 }, metric: { flex: 1, backgroundColor: 'rgba(17,16,14,.8)', borderRadius: 18, padding: 13, borderWidth: 1, borderColor: colors.line }, metricValue: { color: colors.cream, fontSize: 23, fontWeight: '600' }, metricLabel: { color: colors.muted, fontSize: 12, marginTop: 4 }, metricDelta: { color: colors.gold, fontSize: 10, marginTop: 10 }, sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 28, marginBottom: 12 }, sectionTitle: { color: colors.cream, fontSize: 17, fontWeight: '600' }, subsection: { color: colors.gold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 22, marginBottom: 6 }, goldText: { color: colors.gold, fontSize: 12 }, card: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(25,23,20,.9)', borderRadius: 20, padding: 14, borderWidth: 1, borderColor: colors.line }, cardIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(213,175,52,.12)', marginRight: 12 }, cardTitle: { color: colors.cream, fontSize: 14, fontWeight: '600' }, cardBody: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 6 }, cardAction: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginLeft: 10 }, dock: { position: 'absolute', left: 12, right: 12, minHeight: 60, flexDirection: 'row', backgroundColor: 'rgba(22,20,18,.94)', borderWidth: 1, borderColor: colors.line, borderRadius: 26, paddingVertical: 6, paddingHorizontal: 4 }, navItem: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2 }, navItemActive: { backgroundColor: 'rgba(213,175,52,.10)', borderRadius: 18 }, navLabel: { color: colors.muted, fontSize: 10, fontWeight: '600' }, navLabelActive: { color: colors.goldBright }, panel: { backgroundColor: 'rgba(17,16,14,.86)', borderRadius: 24, padding: 20, marginTop: 24, borderWidth: 1, borderColor: colors.line }, secondaryButton: { borderWidth: 1, borderColor: colors.goldMuted, borderRadius: 22, paddingVertical: 12, alignItems: 'center', marginTop: 22 }, secondaryButtonText: { color: colors.goldBright, fontWeight: '600' }, timeline: { marginTop: 22, gap: 18 }, timelineRow: { flexDirection: 'row', gap: 12, minWidth: 0 }, timelineCopy: { flex: 1, minWidth: 0 }, timelineDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.gold, marginTop: 5 }, emptySection: { borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 10, marginTop: 6 }, emptyText: { color: colors.muted, fontSize: 12 }, errorText: { color: '#E6A39B', fontSize: 12, marginTop: 10 }, emptyRow: { backgroundColor: 'rgba(213,175,52,.06)', padding: 14, borderRadius: 16, marginTop: 8 }, settingRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.line }
});
