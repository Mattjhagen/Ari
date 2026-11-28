import { useEffect, useMemo, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBootstrap } from '@/bootstrap/useBootstrap';
import { colors } from '@/theme/colors';
import { recordActivity } from '@/sync/outbox';
import { listActivity } from '@/persistence/database';
import { GoldParticleBackground } from '@/components/effects/GoldParticleBackground';
import { MotionProvider } from '@/motion/MotionContext';
import { OrbPrompt } from '@/components/OrbPrompt';
import { ParticleOrb } from '@/components/effects/ParticleOrb';
import { todayCardKinds, useAppearance } from '@/preferences/AppearanceContext';
import { TodayCards, todayCardLabels } from '@/components/TodayCards';
import { AgentSetup } from '@/onboarding/AgentSetup';
import { loadAgentName, saveAgentName } from '@/onboarding/agentProfile';
import { NativeRecordingControl } from '@/components/NativeRecordingControl';
import { listRecordingSessions, type RecordingSession } from '@/persistence/database';
import { useAudioPlayer } from 'expo-audio';
import { VoicePreferencesPanel } from '@/components/VoicePreferencesPanel';

type Tab = 'Today' | 'Activity' | 'Coaching' | 'Settings';
const logo = require('../assets/icon.png');

function BootstrapScreen({ state, error, onRetry }: { state: string; error?: string | null; onRetry: () => void }) {
  const copy: Record<string, [string, string]> = {
    initializing: ['Waking Field', 'Preparing your local workspace'],
    migrating_database: ['Setting the foundation', 'Applying a safe local schema'],
    restoring_session: ['Restoring your workspace', 'Checking the secure device session'],
    recoverable_error: ['Field needs a second pass', error ?? 'Local startup did not complete'],
  };
  const [title, subtitle] = copy[state] ?? ['Field', 'Ready when you are'];
  return <View style={styles.center}><Image source={logo} style={styles.authLogo} /><Text style={styles.eyebrow}>MMG FIELD</Text><Text style={styles.title}>{title}</Text><Text style={styles.subtitle}>{subtitle}</Text>{state === 'recoverable_error' && <Pressable style={styles.primaryButton} onPress={onRetry}><Text style={styles.primaryButtonText}>Try again</Text></Pressable>}</View>;
}

function SignedOut({ onSignIn }: { onSignIn: () => void }) {
  return <View style={styles.center}><Image source={logo} style={styles.authLogo} /><Text style={styles.eyebrow}>MMG FIELD</Text><Text style={styles.title}>Listen. Understand. Act.</Text><Text style={styles.subtitle}>A local-first workspace for the moments that move a sale forward.</Text><Pressable style={styles.primaryButton} onPress={onSignIn}><Text style={styles.primaryButtonText}>Enter development workspace</Text></Pressable><Text style={styles.caption}>Local development workspace · no network or paid service required.</Text></View>;
}

export default function Home() {
  const { state, profile, error, retry, signInDemo, signOut } = useBootstrap();
  const [tab, setTab] = useState<Tab>('Today');
  const [activityRevision, setActivityRevision] = useState(0);
  const [agent, setAgent] = useState<{ accountId: string; name: string | null }>();
  const [agentError, setAgentError] = useState(false);
  const [agentLoadAttempt, setAgentLoadAttempt] = useState(0);
  const [rename, setRename] = useState<string | null>(null);
  const [renameError, setRenameError] = useState(false);
  const [renamePending, setRenamePending] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [preview, setPreview] = useState(false);
  const [activities, setActivities] = useState<Array<{ id: string; type: string; payload: Record<string, unknown>; createdAt: string; syncState: string }>>([]);
  const [recordings, setRecordings] = useState<RecordingSession[]>([]);
  const [audioLevel, setAudioLevel] = useState(0);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { preferences, update, error: appearanceError } = useAppearance();
  const isReady = state === 'authenticated' || state === 'offline_limited';
  const offline = state === 'offline_limited';
  const heading = useMemo(() => ({ Today: 'Your field rhythm', Activity: 'Activity stream', Coaching: 'Coach’s corner', Settings: 'Workspace settings' }[tab]), [tab]);

  useEffect(() => {
    if (tab !== 'Activity' || !profile) return;
    void listActivity(profile.accountId).then(setActivities);
    void listRecordingSessions(profile.accountId).then(setRecordings);
  }, [tab, profile, activityRevision]);

  const accountId = isReady ? profile?.accountId : undefined;
  useEffect(() => {
    let current = true;
    setAgent(undefined);
    setAgentError(false);
    setPreview(false);
    setHistoryOpen(false);
    setRename(null);
    if (accountId) {
      void loadAgentName(accountId).then((name) => {
        if (current) setAgent({ accountId, name });
      }, () => {
        if (current) setAgentError(true);
      });
    }
    return () => { current = false; };
  }, [accountId, agentLoadAttempt]);

  async function completeAgentSetup(name: string) {
    if (!accountId) return;
    const savedName = await saveAgentName(accountId, name);
    setAgent({ accountId, name: savedName });
  }

  if (state === 'signed_out') return <SignedOut onSignIn={signInDemo} />;
  if (!isReady) return <BootstrapScreen state={state} error={error} onRetry={retry} />;

  if (agentError) return <BootstrapScreen state="recoverable_error" error="Could not open your agent setup." onRetry={() => setAgentLoadAttempt((attempt) => attempt + 1)} />;
  if (!agent || agent.accountId !== accountId) return <BootstrapScreen state="restoring_session" onRetry={retry} />;
  if (agent.name === null) return <AgentSetup initialName="Field" onComplete={completeAgentSetup} />;
  const agentName = agent.name;

  async function saveSample() {
    if (!profile) return;
    await recordActivity(profile.accountId, 'follow_up_requested');
    if (preferences.haptics) void Haptics.selectionAsync();
    setActivityRevision((revision) => revision + 1);
  }
  function selectTab(next: Tab) {
    if (preferences.haptics) void Haptics.selectionAsync();
    setTab(next);
  }

  const isToday = tab === 'Today';
  const sessionState = preview ? 'listening' : 'idle';
  const orbSize = Math.min(244, Math.round(width * 0.61));
  return <MotionProvider enabled={isToday && !historyOpen}><View style={styles.screen}>
    {isToday && !historyOpen && <GoldParticleBackground sessionState={sessionState} />}
    {isToday ? (
      <View style={[styles.today, { paddingTop: insets.top, paddingBottom: insets.bottom + (preview ? 0 : 64) }]}>
        <View style={[styles.orbTools, { top: insets.top + 8 }]}>
          {preview && <Pressable accessibilityRole="button" accessibilityLabel="End animation preview" onPress={() => setPreview(false)} style={styles.iconButton}>
            <Ionicons name="arrow-back" size={24} color={colors.cream} />
          </Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel="Conversation history" onPress={() => setHistoryOpen(true)} style={styles.iconButton}>
            <Ionicons name="time-outline" size={25} color={colors.goldBright} />
          </Pressable>
        </View>
        <View style={styles.orbStage}>
          <Pressable accessibilityRole="button" accessibilityLabel={preview ? 'End animation preview' : 'Tap the orb to start'} onPress={() => setPreview((active) => !active)}>
            <ParticleOrb state={sessionState} size={orbSize} audioLevel={audioLevel} />
          </Pressable>
          <Text style={styles.agentName} numberOfLines={1} adjustsFontSizeToFit>{agentName}</Text>
          <>{preview ? <Text style={styles.orbStatus}>Listening preview · microphone off</Text> : <OrbPrompt paused={historyOpen} />}</>
          {!preview && profile && <NativeRecordingControl accountId={profile.accountId} onLevel={setAudioLevel} onSaved={() => { setActivityRevision(n => n + 1); void listRecordingSessions(profile.accountId).then(setRecordings); }} />}
        </View>
        {!preview && preferences.todayCards.length > 0 && <TodayCards enabled={preferences.todayCards} dismissed={preferences.dismissedTodayCards} onDismiss={(kind) => { void update({ dismissedTodayCards: [...preferences.dismissedTodayCards, kind] }); }} />}
      </View>
    ) : <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 138 + insets.bottom }]} showsVerticalScrollIndicator={false}>
      <View style={styles.topRow}><View style={styles.headerIdentity}><Image source={logo} style={styles.headerLogo} /><View style={styles.headerCopy}><Text style={styles.eyebrow}>MMG FIELD</Text><Text adjustsFontSizeToFit minimumFontScale={0.78} numberOfLines={1} style={styles.heading}>{heading}</Text></View></View><View style={styles.statusPill}><View style={styles.statusDot} /><Text allowFontScaling={false} numberOfLines={1} style={styles.statusText}>{offline ? 'Offline ready' : 'Local ready'}</Text></View></View>
      {tab === 'Activity' && <><Panel title="Recorded sessions"><Text style={styles.cardBody}>Session files and processing status saved on this device. Upload remains queued until the authorized Ari API is available.</Text>{recordings.length === 0 ? <Timeline title="No recordings yet" detail="Start a recording from Today to create a session." /> : recordings.map(session => <RecordingReview key={session.id} session={session} />)}</Panel><Panel title="Recent activity"><View style={styles.timeline}>{activities.length === 0 ? <Timeline title="No local events yet" detail="Sample activity stays on this device." /> : activities.map((activity) => <Timeline key={activity.id} title={activity.type === 'activity.created' ? 'Activity captured' : humanizeDisposition(activity.type)} detail={`${humanizeDisposition(String(activity.payload.disposition ?? 'event'))} · ${humanizeSyncState(activity.syncState)} · ${formatActivityDate(activity.createdAt)}`} />)}</View></Panel></>}
      {tab === 'Activity' && <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={() => void saveSample()}><Text style={styles.secondaryButtonText}>Save sample activity</Text></Pressable>}
      {tab === 'Coaching' && <Panel title="A quieter kind of coaching"><Text style={styles.cardBody}>No coaching has been generated yet. These spaces will fill from authorized conversation evidence.</Text><EmptySection title="Latest coaching insight" /><EmptySection title="Today’s strengths" /><EmptySection title="Improvement opportunities" /><EmptySection title="Objection-handling practice" /><EmptySection title="Periodic debriefing" /><EmptySection title="End-of-day review" /><EmptySection title="Coaching history" /></Panel>}
      {tab === 'Settings' && <><Panel title="Account"><Text style={styles.cardBody}>Agent name: {agentName}</Text><Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={() => { setRenameError(false); setRename(agentName); }}><Text style={styles.secondaryButtonText}>Rename agent</Text></Pressable><Text style={styles.cardBody}>Signed in as {profile?.displayName}. {offline ? 'Offline-limited' : 'Local'} mode.</Text><Pressable style={styles.secondaryButton} onPress={signOut}><Text style={styles.secondaryButtonText}>Sign out</Text></Pressable></Panel><Panel title="Appearance"><SettingRow label="Today background glitter" value={preferences.ambientParticles} onChange={(value) => { void update({ ambientParticles: value }); }} /><SettingRow label="Motion-reactive effects" value={preferences.motionReactive} onChange={(value) => { void update({ motionReactive: value }); }} /><SettingRow label="Reduced motion" value={preferences.reducedMotion} onChange={(value) => { void update({ reducedMotion: value }); }} /><SettingRow label="Haptic feedback" value={preferences.haptics} onChange={(value) => { void update({ haptics: value }); }} /><IntensityRow value={preferences.particleIntensity} onChange={(value) => { void update({ particleIntensity: value }); }} />{appearanceError && <Text style={styles.errorText}>{appearanceError}</Text>}</Panel><Panel title="Today cards">
        {todayCardKinds.map((kind) => <SettingRow key={kind} label={todayCardLabels[kind]} value={preferences.todayCards.includes(kind)} onChange={(enabled) => {
          void update({ todayCards: enabled ? [...preferences.todayCards, kind] : preferences.todayCards.filter((card) => card !== kind) });
        }} />)}
        <Text style={styles.cardBody}>Preview content. QuickBooks is disconnected.</Text>
        {preferences.dismissedTodayCards.length > 0 && <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={() => { void update({ dismissedTodayCards: [] }); }}><Text style={styles.secondaryButtonText}>Restore dismissed cards</Text></Pressable>}
      </Panel>{profile && <Panel title="Personalization · Voice"><VoicePreferencesPanel accountId={profile.accountId} /></Panel>}<Panel title="Privacy and application"><Text style={styles.cardBody}>Microphone recording is available for explicit user-started sessions. Cloud upload and AI processing wait for backend authorization.</Text><Text style={styles.cardBody}>Ari Dev · version 0.1.0 · local build</Text></Panel></>}
    </ScrollView>}
    {!preview && <View style={[styles.dock, { bottom: Math.max(insets.bottom, 8) }]}>{(['Today', 'Activity', 'Coaching', 'Settings'] as Tab[]).map((item) => <Pressable key={item} accessibilityRole="tab" accessibilityLabel={item} accessibilityState={{ selected: tab === item }} onPress={() => selectTab(item)} style={[styles.navItem, tab === item && styles.navItemActive]}><Ionicons name={({ Today: 'home-outline', Activity: 'pulse-outline', Coaching: 'bulb-outline', Settings: 'settings-outline' } as const)[item] as keyof typeof Ionicons.glyphMap} size={20} color={tab === item ? colors.goldBright : colors.muted} /><Text adjustsFontSizeToFit minimumFontScale={0.78} numberOfLines={1} style={[styles.navLabel, tab === item && styles.navLabelActive]}>{item}</Text></Pressable>)}</View>}
    <Modal visible={historyOpen} animationType="slide" onRequestClose={() => setHistoryOpen(false)}>
      <View style={[styles.history, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 20 }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to the orb" onPress={() => setHistoryOpen(false)} style={styles.iconButton}>
          <Ionicons name="arrow-back" size={24} color={colors.cream} />
        </Pressable>
        <Text accessibilityRole="header" style={styles.heading}>Conversation history</Text>
        <Text style={styles.cardBody}>No transcripts yet. Saved conversations will appear here when transcript support is available.</Text>
      </View>
    </Modal>
    <Modal visible={rename !== null} animationType="slide" onRequestClose={() => setRename(null)}>
      <View style={[styles.history, { paddingTop: insets.top + 16 }]}>
        <Text accessibilityRole="header" style={styles.heading}>Rename your agent</Text>
        {renameError && <Text style={styles.errorText}>Could not save the name. Please try again.</Text>}
        <TextInput accessibilityLabel="Agent name" maxLength={40} value={rename ?? ''} onChangeText={setRename} style={styles.renameInput} placeholder="Field" placeholderTextColor={colors.muted} />
        <Pressable accessibilityRole="button" style={styles.secondaryButton} disabled={renamePending} onPress={async () => {
          setRenamePending(true);
          setRenameError(false);
          try { await completeAgentSetup(rename ?? ''); setRename(null); }
          catch { setRenameError(true); }
          finally { setRenamePending(false); }
        }}><Text style={styles.secondaryButtonText}>Save name</Text></Pressable>
        <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={() => setRename(null)}><Text style={styles.secondaryButtonText}>Cancel</Text></Pressable>
      </View>
    </Modal>
  </View></MotionProvider>;
}

function humanizeDisposition(value: string) { return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function humanizeSyncState(value: string) { return ({ pending: 'Waiting to sync', acknowledged: 'Saved locally', uploading: 'Syncing' }[value] ?? humanizeDisposition(value)); }
function formatActivityDate(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }
function Panel({ title, children }: { title: string; children: React.ReactNode }) { return <View style={styles.panel}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>; }
function Timeline({ title, detail }: { title: string; detail: string }) { return <View style={styles.timelineRow}><View style={styles.timelineDot} /><View style={styles.timelineCopy}><Text numberOfLines={1} style={styles.cardTitle}>{title}</Text><Text numberOfLines={2} style={styles.cardBody}>{detail}</Text></View></View>; }
function RecordingReview({ session }: { session: RecordingSession }) {
  const player = useAudioPlayer(session.localUri);
  const [playing, setPlaying] = useState(false);
  return <View style={styles.emptySection}>
    <Text style={styles.cardTitle}>Recording · {Math.floor(session.durationMs / 60000)}:{String(Math.floor(session.durationMs / 1000) % 60).padStart(2, '0')}</Text>
    <Text style={styles.cardBody}>Upload: {humanizeDisposition(session.uploadState)} · Processing: {humanizeDisposition(session.processingState)}</Text>
    <Pressable accessibilityRole="button" onPress={() => { if (playing) player.pause(); else player.play(); setPlaying(!playing); }} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>{playing ? 'Pause audio' : 'Play recording'}</Text></Pressable>
    {session.transcript && <Text style={styles.cardBody}>Transcript: {session.transcript}</Text>}
    {session.coaching && <Text style={styles.cardBody}>Coaching: {JSON.stringify(session.coaching)}</Text>}
    {session.lastError && <Text style={styles.errorText}>{session.lastError}</Text>}
  </View>;
}
function EmptySection({ title }: { title: string }) { return <View style={styles.emptySection}><Text style={styles.subsection}>{title}</Text><Text style={styles.emptyText}>Available when authorized evidence is present.</Text></View>; }
function SettingRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) { return <View style={styles.settingRow}><Text style={styles.cardTitle}>{label}</Text><Switch accessibilityLabel={label} accessibilityRole="switch" value={value} onValueChange={onChange} trackColor={{ false: colors.line, true: colors.goldMuted }} thumbColor={value ? colors.cream : colors.muted} /></View>; }
function IntensityRow({ value, onChange }: { value: 'low' | 'medium' | 'high'; onChange: (value: 'low' | 'medium' | 'high') => void }) { const next = value === 'low' ? 'medium' : value === 'medium' ? 'high' : 'low'; return <Pressable accessibilityRole="button" accessibilityLabel={`Particle intensity ${value}. Change to ${next}`} onPress={() => onChange(next)} style={styles.settingRow}><Text style={styles.cardTitle}>Particle intensity</Text><Text style={styles.goldText}>{humanizeDisposition(value)}</Text></Pressable>; }

const styles = StyleSheet.create({
  today: { flex: 1 },
  orbTools: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'flex-end', zIndex: 2 },
  iconButton: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' },
  agentName: { color: colors.cream, fontSize: 24, fontWeight: '600', letterSpacing: 0.5, marginTop: 10, maxWidth: '85%' },
  history: { flex: 1, backgroundColor: colors.black, paddingHorizontal: 22, gap: 14 },
  renameInput: { color: colors.cream, minHeight: 52, borderRadius: 14, borderColor: colors.line, borderWidth: 1, paddingHorizontal: 14 },
  screen: { flex: 1, backgroundColor: 'transparent' }, content: { padding: 20, paddingTop: 58 }, center: { flex: 1, backgroundColor: 'transparent', alignItems: 'center', justifyContent: 'center', padding: 30 }, authLogo: { width: 116, height: 116, borderRadius: 30, marginBottom: 18 }, eyebrow: { color: colors.gold, fontSize: 11, letterSpacing: 2.4, fontWeight: '700' }, title: { color: colors.cream, fontSize: 30, lineHeight: 36, textAlign: 'center', fontWeight: '600', marginTop: 14 }, subtitle: { color: colors.muted, fontSize: 15, lineHeight: 23, textAlign: 'center', marginTop: 12, maxWidth: 310 }, heading: { color: colors.cream, fontSize: 23, fontWeight: '600', marginTop: 6 }, headerIdentity: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 }, headerCopy: { flexShrink: 1, minWidth: 0 }, headerLogo: { width: 34, height: 34, borderRadius: 10 }, topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }, statusPill: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 10 }, statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success, marginRight: 6 }, statusText: { color: colors.muted, fontSize: 10 }, orbStage: { flex: 1, alignItems: 'center', justifyContent: 'center' }, orbStatus: { color: colors.muted, fontSize: 15, letterSpacing: 0.4, marginTop: 8, textAlign: 'center' }, primaryButton: { backgroundColor: colors.gold, paddingVertical: 14, paddingHorizontal: 19, borderRadius: 24, marginTop: 25 }, primaryButtonText: { color: colors.black, fontWeight: '700', fontSize: 14 }, caption: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 16 }, metrics: { flexDirection: 'row', gap: 9, marginTop: 14 }, metric: { flex: 1, backgroundColor: 'rgba(17,16,14,.8)', borderRadius: 18, padding: 13, borderWidth: 1, borderColor: colors.line }, metricValue: { color: colors.cream, fontSize: 23, fontWeight: '600' }, metricLabel: { color: colors.muted, fontSize: 12, marginTop: 4 }, metricDelta: { color: colors.gold, fontSize: 10, marginTop: 10 }, sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 28, marginBottom: 12 }, sectionTitle: { color: colors.cream, fontSize: 17, fontWeight: '600' }, subsection: { color: colors.gold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 22, marginBottom: 6 }, goldText: { color: colors.gold, fontSize: 12 }, card: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(25,23,20,.9)', borderRadius: 20, padding: 14, borderWidth: 1, borderColor: colors.line }, cardIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(213,175,52,.12)', marginRight: 12 }, cardTitle: { color: colors.cream, fontSize: 14, fontWeight: '600' }, cardBody: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 6 }, cardAction: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginLeft: 10 }, dock: { position: 'absolute', left: 12, right: 12, minHeight: 60, flexDirection: 'row', backgroundColor: 'rgba(22,20,18,.94)', borderWidth: 1, borderColor: colors.line, borderRadius: 26, paddingVertical: 6, paddingHorizontal: 4 }, navItem: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2 }, navItemActive: { backgroundColor: 'rgba(213,175,52,.10)', borderRadius: 18 }, navLabel: { color: colors.muted, fontSize: 10, fontWeight: '600' }, navLabelActive: { color: colors.goldBright }, panel: { backgroundColor: 'rgba(17,16,14,.86)', borderRadius: 24, padding: 20, marginTop: 24, borderWidth: 1, borderColor: colors.line }, secondaryButton: { borderWidth: 1, borderColor: colors.goldMuted, borderRadius: 22, paddingVertical: 12, alignItems: 'center', marginTop: 22 }, secondaryButtonText: { color: colors.goldBright, fontWeight: '600' }, timeline: { marginTop: 22, gap: 18 }, timelineRow: { flexDirection: 'row', gap: 12, minWidth: 0 }, timelineCopy: { flex: 1, minWidth: 0 }, timelineDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.gold, marginTop: 5 }, emptySection: { borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 10, marginTop: 6 }, emptyText: { color: colors.muted, fontSize: 12 }, errorText: { color: '#E6A39B', fontSize: 12, marginTop: 10 }, emptyRow: { backgroundColor: 'rgba(213,175,52,.06)', padding: 14, borderRadius: 16, marginTop: 8 }, settingRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.line }
});
