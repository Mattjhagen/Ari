import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, AppState, Image, LayoutAnimation, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, useWindowDimensions, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBootstrap } from '@/bootstrap/useBootstrap';
import type { AppearanceMode } from '@/theme/colors';
import { listActivity } from '@/persistence/database';
import { GoldParticleBackground } from '@/components/effects/GoldParticleBackground';
import { MotionProvider } from '@/motion/MotionContext';
import { OrbPrompt } from '@/components/OrbPrompt';
import { ParticleOrb } from '@/components/effects/ParticleOrb';
import { todayCardKinds, useAppearance, useTheme } from '@/preferences/AppearanceContext';
import { TodayCards, todayCardLabels } from '@/components/TodayCards';
import { AgentSetup } from '@/onboarding/AgentSetup';
import { loadAgentName, saveAgentName } from '@/onboarding/agentProfile';
import { NativeRecordingControl } from '@/components/NativeRecordingControl';
import { listRecordingSessions, type RecordingSession } from '@/persistence/database';
import { VoicePreferencesPanel } from '@/components/VoicePreferencesPanel';
import { BackendConnectionPanel } from '@/components/BackendConnectionPanel';
import { drainRecordingQueue, recoverInterruptedRecordings, refreshRecordingStatuses, removeRecording, retryProcessing } from '@/services/uploadQueue';
import { getAudioUrl } from '@/services/ariApi';
import { decryptRecordingToCache, deleteQueuedAudio } from '@/services/secureAudioQueue';
import { useAudioPlayback, useAudioPlaybackOwner } from '@/audio/AudioPlaybackProvider';
import { DEFAULT_HISTORY_SECTION, getVisibleSurface, HISTORY_SECTIONS, PRIMARY_TABS, PRIMARY_TAB_ICONS, type HistorySection, type PrimaryTab } from '@/navigation/tabs';

type Tab = PrimaryTab;
const logo = require('../assets/icon.png');

function BootstrapScreen({ state, error, onRetry }: { state: string; error?: string | null; onRetry: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const copy: Record<string, [string, string]> = {
    initializing: ['Waking Ari', 'Preparing your local workspace'],
    migrating_database: ['Setting the foundation', 'Applying a safe local schema'],
    restoring_session: ['Restoring your workspace', 'Checking the secure device session'],
    recoverable_error: ['Ari needs a second pass', error ?? 'Local startup did not complete'],
  };
  const [title, subtitle] = copy[state] ?? ['Field', 'Ready when you are'];
  return <View style={styles.center}><Image source={logo} style={styles.authLogo} /><Text style={styles.eyebrow}>ARI</Text><Text style={styles.title}>{title}</Text><Text style={styles.subtitle}>{subtitle}</Text>{state === 'recoverable_error' && <Pressable style={styles.primaryButton} onPress={onRetry}><Text style={styles.primaryButtonText}>Try again</Text></Pressable>}</View>;
}

function SignedOut({ onSignIn }: { onSignIn: () => void }) {
  const styles = useStyles();
  return <View style={styles.center}><Image source={logo} style={styles.authLogo} /><Text style={styles.eyebrow}>ARI</Text><Text style={styles.title}>Listen. Understand. Act.</Text><Text style={styles.subtitle}>A local-first workspace for the moments that move a sale forward.</Text><Pressable style={styles.primaryButton} onPress={onSignIn}><Text style={styles.primaryButtonText}>Enter development workspace</Text></Pressable><Text style={styles.caption}>Local development workspace · no network or paid service required.</Text></View>;
}

export default function Home() {
  const styles = useStyles();
  const { colors, mode } = useTheme();
  const playback = useAudioPlayback();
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
  const [historySection, setHistorySection] = useState<HistorySection>(DEFAULT_HISTORY_SECTION);
  const [historySearchOpen, setHistorySearchOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState('');
  const historyScrollOffsets = useRef<Record<HistorySection, number>>({ Conversations: 0, Recordings: 0, Activity: 0 });
  const historyScrollRefs = useRef<Partial<Record<HistorySection, ScrollView | null>>>({});
  const [preview, setPreview] = useState(false);
  const [activities, setActivities] = useState<Array<{ id: string; type: string; payload: Record<string, unknown>; createdAt: string; syncState: string }>>([]);
  const [recordings, setRecordings] = useState<RecordingSession[]>([]);
  const [audioLevel, setAudioLevel] = useState(0);
  const [recordingActive, setRecordingActive] = useState(false);
  const [recordingDurationMs, setRecordingDurationMs] = useState(0);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { preferences, update, error: appearanceError } = useAppearance();
  const isReady = state === 'authenticated' || state === 'offline_limited';
  const offline = state === 'offline_limited';
  const heading = useMemo(() => ({ Today: 'Your field rhythm', Intel: 'Ari Intel', Coaching: 'Coach’s corner', Settings: 'Workspace settings' }[tab]), [tab]);

  useEffect(() => {
    if (!historyOpen || !profile) return;
    void listActivity(profile.accountId).then(setActivities);
    void listRecordingSessions(profile.accountId).then(setRecordings);
  }, [historyOpen, profile, activityRevision]);

  const accountId = isReady ? profile?.accountId : undefined;
  useEffect(() => {
    if (!accountId) return;
    let active = true;
    let running = false;
    let recoveryCompleted = false;
    const sync = async () => {
      if (running || !active || AppState.currentState !== 'active') return;
      running = true;
      try {
        if (!recoveryCompleted) { await recoverInterruptedRecordings(accountId); recoveryCompleted = true; }
        await drainRecordingQueue(accountId);
        await refreshRecordingStatuses(accountId);
        const rows = await listRecordingSessions(accountId);
        if (active) setRecordings(rows);
      } catch { /* offline and provider failures remain durable and are retried later */ }
      finally { running = false; }
    };
    const networkSubscription = NetInfo.addEventListener(state => { if (state.isConnected) void sync(); });
    const appSubscription = AppState.addEventListener('change', state => { if (state === 'active') void sync(); });
    void sync();
    const timer = setInterval(() => void sync(), 12_000);
    return () => { active = false; clearInterval(timer); networkSubscription(); appSubscription.remove(); };
  }, [accountId]);
  useEffect(() => {
    let current = true;
    setAgent(undefined);
    setAgentError(false);
    setPreview(false);
    setHistoryOpen(false);
    setHistorySection(DEFAULT_HISTORY_SECTION);
    setHistorySearchOpen(false);
    setHistorySearch('');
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

  function requestSignOut() {
    if (recordingActive) {
      Alert.alert('Recording is active', 'End and save the recording from the visible recording control before signing out.');
      return;
    }
    void signOut();
  }

  if (state === 'signed_out') return <SignedOut onSignIn={signInDemo} />;
  if (!isReady) return <BootstrapScreen state={state} error={error} onRetry={retry} />;

  if (agentError) return <BootstrapScreen state="recoverable_error" error="Could not open your agent setup." onRetry={() => setAgentLoadAttempt((attempt) => attempt + 1)} />;
  if (!agent || agent.accountId !== accountId) return <BootstrapScreen state="restoring_session" onRetry={retry} />;
  if (agent.name === null) return <AgentSetup initialName="Field" accountId={profile!.accountId} onComplete={completeAgentSetup} />;
  const agentName = agent.name;

  function selectTab(next: Tab) {
    playback.pause();
    if (preferences.haptics) void Haptics.selectionAsync();
    setTab(next);
  }
  function selectHistorySection(next: HistorySection) {
    if (historySection === next) return;
    playback.pause();
    if (preferences.haptics) void Haptics.selectionAsync();
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setHistorySection(next);
    requestAnimationFrame(() => historyScrollRefs.current[next]?.scrollTo({ y: historyScrollOffsets.current[next], animated: false }));
  }

  const isToday = tab === 'Today';
  const visibleSurface = getVisibleSurface(tab, historyOpen);
  const sessionState = preview ? 'listening' : 'idle';
  const orbSize = Math.min(244, Math.round(width * 0.61));
  return <MotionProvider enabled={isToday && !historyOpen}><View style={styles.screen}>
    {isToday && !historyOpen && <GoldParticleBackground sessionState={sessionState} />}
    <View style={[styles.today, !isToday && styles.todayHidden, { paddingTop: insets.top, paddingBottom: insets.bottom + (preview ? 0 : 64) }]}>
        <View style={[styles.orbTools, { top: insets.top + 8 }]}>
          {preview && <Pressable accessibilityRole="button" accessibilityLabel="End animation preview" onPress={() => setPreview(false)} style={styles.iconButton}>
            <Ionicons name="arrow-back" size={24} color={colors.cream} />
          </Pressable>}
          <Pressable accessibilityRole="button" accessibilityLabel="History" onPress={() => { playback.pause(); setHistorySection(DEFAULT_HISTORY_SECTION); setHistorySearch(''); setHistorySearchOpen(false); setHistoryOpen(true); }} style={styles.iconButton}>
            <Ionicons name="time-outline" size={25} color={colors.goldBright} />
          </Pressable>
        </View>
        <View style={styles.orbStage}>
          <Pressable accessibilityRole="button" accessibilityLabel={preview ? 'End animation preview' : 'Tap the orb to start'} onPress={() => setPreview((active) => !active)}>
            <ParticleOrb state={sessionState} size={orbSize} audioLevel={audioLevel} />
          </Pressable>
          <Text style={styles.agentName} numberOfLines={1} adjustsFontSizeToFit>{agentName}</Text>
          <>{preview ? <Text style={styles.orbStatus}>Listening preview · microphone off</Text> : <OrbPrompt paused={historyOpen} />}</>
          {profile && <NativeRecordingControl key={`recording-${profile.accountId}`} visible={isToday && !preview} accountId={profile.accountId} onLevel={setAudioLevel} onRecordingChange={setRecordingActive} onDurationChange={setRecordingDurationMs} onSaved={() => { setActivityRevision(n => n + 1); void listRecordingSessions(profile.accountId).then(setRecordings); }} />}
        </View>
        {!preview && preferences.todayCards.length > 0 && <TodayCards enabled={preferences.todayCards} dismissed={preferences.dismissedTodayCards} onDismiss={(kind) => { void update({ dismissedTodayCards: [...preferences.dismissedTodayCards, kind] }); }} />}
    </View>
    {!isToday && <ScrollView contentContainerStyle={[styles.content, { paddingBottom: 138 + insets.bottom }]} showsVerticalScrollIndicator={false}>
      <View style={styles.topRow}><View style={styles.headerIdentity}><Image source={logo} style={styles.headerLogo} /><View style={styles.headerCopy}><Text style={styles.eyebrow}>ARI</Text><Text adjustsFontSizeToFit minimumFontScale={0.78} numberOfLines={1} style={styles.heading}>{heading}</Text></View></View><View style={styles.statusPill}><View style={styles.statusDot} /><Text adjustsFontSizeToFit minimumFontScale={0.72} numberOfLines={1} style={styles.statusText}>{offline ? 'Offline ready' : 'Local ready'}</Text></View></View>
      {tab === 'Intel' && <Panel title="Your intelligence feed"><Text style={styles.cardBody}>Ari Intel is not connected to verified news sources yet. Your feed will appear here when attributable articles and authorized personalization are available.</Text><Text style={styles.subsection}>Coming into view</Text><Text style={styles.cardBody}>Industry · Technology · Sales and leadership · Local market · Personal interests</Text><Text style={styles.caption}>Ari will show real articles with publisher, source link and publication date. No sample stories are shown.</Text></Panel>}
      {tab === 'Coaching' && <><Panel title="Conversation coaching">{recordings.filter(session => session.coaching).length ? recordings.filter(session => session.coaching).map(session => <RecordingReview key={session.id} session={session} onChange={() => { if (profile) void listRecordingSessions(profile.accountId).then(setRecordings); }} />) : <><Text style={styles.cardBody}>No coaching has been generated yet. Results appear here only after successful provider processing.</Text><EmptySection title="Latest coaching insight" /><EmptySection title="Today’s strengths" /><EmptySection title="Improvement opportunities" /><EmptySection title="Objection-handling practice" /><EmptySection title="Periodic debriefing" /><EmptySection title="End-of-day review" /><EmptySection title="Coaching history" /></>}</Panel></>}
      {tab === 'Settings' && <><Panel title="Account"><Text style={styles.cardBody}>Agent name: {agentName}</Text><Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={() => { setRenameError(false); setRename(agentName); }}><Text style={styles.secondaryButtonText}>Rename agent</Text></Pressable><Text style={styles.cardBody}>Signed in as {profile?.displayName}. {offline ? 'Offline-limited' : 'Local'} mode.</Text><Pressable style={styles.secondaryButton} onPress={requestSignOut}><Text style={styles.secondaryButtonText}>Sign out</Text></Pressable></Panel><Panel title="Appearance"><ThemeModeRow value={preferences.themeMode} onChange={(value) => { void update({ themeMode: value }); }} /><SettingRow label="High-contrast outdoor mode" value={preferences.highContrastOutdoor} onChange={(value) => { void update({ highContrastOutdoor: value }); }} /><SettingRow label="Today background glitter" value={preferences.ambientParticles} onChange={(value) => { void update({ ambientParticles: value }); }} /><SettingRow label="Motion-reactive effects" value={preferences.motionReactive} onChange={(value) => { void update({ motionReactive: value }); }} /><SettingRow label="Reduced motion" value={preferences.reducedMotion} onChange={(value) => { void update({ reducedMotion: value }); }} /><SettingRow label="Haptic feedback" value={preferences.haptics} onChange={(value) => { void update({ haptics: value }); }} /><IntensityRow value={preferences.particleIntensity} onChange={(value) => { void update({ particleIntensity: value }); }} /><Text style={styles.cardBody}>{mode === 'dark' ? 'Dark' : 'Light'} appearance active.</Text>{appearanceError && <Text style={styles.errorText}>{appearanceError}</Text>}</Panel><Panel title="Today cards">
        {todayCardKinds.map((kind) => <SettingRow key={kind} label={todayCardLabels[kind]} value={preferences.todayCards.includes(kind)} onChange={(enabled) => {
          void update({ todayCards: enabled ? [...preferences.todayCards, kind] : preferences.todayCards.filter((card) => card !== kind) });
        }} />)}
        <Text style={styles.cardBody}>Preview content. QuickBooks is disconnected.</Text>
        {preferences.dismissedTodayCards.length > 0 && <Pressable accessibilityRole="button" style={styles.secondaryButton} onPress={() => { void update({ dismissedTodayCards: [] }); }}><Text style={styles.secondaryButtonText}>Restore dismissed cards</Text></Pressable>}
      </Panel>{profile && <Panel title="Cloud connection"><BackendConnectionPanel accountId={profile.accountId} onConnected={() => setActivityRevision(revision => revision + 1)} /></Panel>}{profile && <Panel title="Personalization · Voice"><VoicePreferencesPanel key={`voice-${activityRevision}`} accountId={profile.accountId} /></Panel>}<Panel title="Privacy and application"><Text style={styles.cardBody}>Only recordings you start are uploaded. Files stay queued on-device until the authenticated backend verifies the R2 checksum. Delete a session here to remove its source audio, transcript, coaching and debrief.</Text><Text style={styles.cardBody}>Ari · version 0.4.0</Text></Panel></>}
    </ScrollView>}
    {!preview && <View style={[styles.dock, { bottom: Math.max(insets.bottom, 8) }]}>{PRIMARY_TABS.map((item) => <Pressable key={item} accessibilityRole="tab" accessibilityLabel={item} accessibilityState={{ selected: tab === item }} onPress={() => selectTab(item)} style={[styles.navItem, tab === item && styles.navItemActive]}><Ionicons name={PRIMARY_TAB_ICONS[item] as keyof typeof Ionicons.glyphMap} size={20} color={tab === item ? colors.goldBright : colors.muted} /><Text adjustsFontSizeToFit minimumFontScale={0.78} numberOfLines={1} style={[styles.navLabel, tab === item && styles.navLabelActive]}>{item}</Text></Pressable>)}</View>}
    {recordingActive && !isToday && <Pressable accessibilityRole="button" accessibilityLabel={`Synthetic recording active, ${Math.floor(recordingDurationMs / 60000)} minutes ${Math.floor(recordingDurationMs / 1000) % 60} seconds. Return to Today to end recording.`} onPress={() => selectTab('Today')} style={[styles.recordingBanner, { bottom: Math.max(insets.bottom, 8) + 66 }]}><View style={styles.recordingDot} /><Text numberOfLines={1} style={styles.recordingBannerText}>Synthetic recording · {Math.floor(recordingDurationMs / 60000)}:{String(Math.floor(recordingDurationMs / 1000) % 60).padStart(2, '0')}</Text><Text style={styles.recordingBannerAction}>Today</Text></Pressable>}
    <Modal visible={visibleSurface === 'History'} animationType="slide" onRequestClose={() => setHistoryOpen(false)}>
      <View style={[styles.history, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.historyHeader}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back to Today" onPress={() => setHistoryOpen(false)} style={styles.historyBack}><Ionicons name="arrow-back" size={24} color={colors.goldBright} /></Pressable>
          <Text accessibilityRole="header" style={styles.historyTitle}>History</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={historySearchOpen ? 'Close history search' : 'Search history'} onPress={() => { setHistorySearchOpen(open => !open); if (historySearchOpen) setHistorySearch(''); }} style={styles.historySearchButton}><Ionicons name={historySearchOpen ? 'close' : 'search'} size={22} color={colors.goldBright} /></Pressable>
        </View>
        {historySearchOpen && <TextInput accessibilityLabel={`Search ${historySection.toLowerCase()}`} placeholder={`Search ${historySection.toLowerCase()}`} placeholderTextColor={colors.muted} value={historySearch} onChangeText={setHistorySearch} autoFocus style={styles.historySearchInput} returnKeyType="search" />}
        <View accessibilityRole="tablist" style={styles.historySegments}>{HISTORY_SECTIONS.map(section => <Pressable key={section} accessibilityRole="tab" accessibilityState={{ selected: historySection === section }} onPress={() => selectHistorySection(section)} style={[styles.historySegment, historySection === section && styles.historySegmentSelected]}><Text adjustsFontSizeToFit minimumFontScale={0.8} numberOfLines={1} style={[styles.historySegmentText, historySection === section && styles.historySegmentTextSelected]}>{section}</Text></Pressable>)}</View>
        <View style={styles.historyBody}>
          <ScrollView ref={ref => { historyScrollRefs.current.Conversations = ref; }} onScroll={event => { historyScrollOffsets.current.Conversations = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={100} style={[styles.historyScroll, historySection !== 'Conversations' && styles.historyScrollHidden]} contentContainerStyle={styles.historyScrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Pressable accessibilityRole="button" onPress={() => Alert.alert('Conversations are coming soon', 'Private conversations with Ari are not available in this build. No conversation has been created.')} style={styles.newConversation}><Ionicons name="add" size={18} color={colors.goldBright} /><Text style={styles.newConversationText}>New conversation</Text></Pressable>
            <View style={styles.conversationEmpty}><Ionicons name="chatbubble-ellipses-outline" size={34} color={colors.purpleMuted} /><Text style={styles.conversationEmptyTitle}>Your conversations will appear here</Text><Text style={styles.conversationEmptyCopy}>Private conversations stay separate from work recordings and personal memory.</Text></View>
          </ScrollView>
          <ScrollView ref={ref => { historyScrollRefs.current.Recordings = ref; }} onScroll={event => { historyScrollOffsets.current.Recordings = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={100} style={[styles.historyScroll, historySection !== 'Recordings' && styles.historyScrollHidden]} contentContainerStyle={styles.historyScrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {recordings.filter(session => matchesRecordingSearch(session, historySearch)).length === 0 ? <Timeline title={historySearch ? 'No matching recordings' : 'No recordings yet'} detail={historySearch ? 'Try another search.' : 'Start an authorized synthetic session from Today.'} /> : [...recordings].filter(session => matchesRecordingSearch(session, historySearch)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(session => <RecordingReview key={session.id} session={session} historyMode onChange={() => { if (profile) void listRecordingSessions(profile.accountId).then(setRecordings); }} />)}
          </ScrollView>
          <ScrollView ref={ref => { historyScrollRefs.current.Activity = ref; }} onScroll={event => { historyScrollOffsets.current.Activity = event.nativeEvent.contentOffset.y; }} scrollEventThrottle={100} style={[styles.historyScroll, historySection !== 'Activity' && styles.historyScrollHidden]} contentContainerStyle={styles.historyScrollContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {activities.filter(activity => matchesActivitySearch(activity, historySearch)).length === 0 ? <Timeline title={historySearch ? 'No matching activity' : 'No recent activity'} detail={historySearch ? 'Try another search.' : 'Saved work events and follow-ups will appear here.'} /> : <View style={styles.timeline}>{[...activities].filter(activity => matchesActivitySearch(activity, historySearch)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(activity => <Timeline key={activity.id} title={activity.type === 'activity.created' ? 'Activity captured' : humanizeDisposition(activity.type)} detail={`${humanizeDisposition(String(activity.payload.disposition ?? 'event'))} · ${humanizeSyncState(activity.syncState)} · ${formatActivityDate(activity.createdAt)}`} />)}</View>}
          </ScrollView>
        </View>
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
function matchesRecordingSearch(session: RecordingSession, query: string) { const term = query.trim().toLocaleLowerCase(); return !term || [session.createdAt, session.transcript, session.processingState, session.uploadState, session.lastError].some(value => String(value ?? '').toLocaleLowerCase().includes(term)); }
function matchesActivitySearch(activity: { type: string; payload: Record<string, unknown>; createdAt: string; syncState: string }, query: string) { const term = query.trim().toLocaleLowerCase(); return !term || [activity.type, JSON.stringify(activity.payload), activity.createdAt, activity.syncState].some(value => String(value ?? '').toLocaleLowerCase().includes(term)); }
function Panel({ title, children }: { title: string; children: React.ReactNode }) { const styles = useStyles(); return <View style={styles.panel}><Text style={styles.sectionTitle}>{title}</Text>{children}</View>; }
function Timeline({ title, detail }: { title: string; detail: string }) { const styles = useStyles(); return <View style={styles.timelineRow}><View style={styles.timelineDot} /><View style={styles.timelineCopy}><Text numberOfLines={1} style={styles.cardTitle}>{title}</Text><Text numberOfLines={2} style={styles.cardBody}>{detail}</Text></View></View>; }
function RecordingReview({ session, onChange, historyMode = false }: { session: RecordingSession; onChange: () => void; historyMode?: boolean }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const playback = useAudioPlayback();
  const playbackOwner = `recording:${session.accountId}:${session.id}`;
  const playing = useAudioPlaybackOwner(playbackOwner);
  const [message, setMessage] = useState('');
  const [expanded, setExpanded] = useState(!historyMode);
  const mounted = useRef(true);
  const temporaryAudio = useRef<string | undefined>(undefined);
  const request = useRef<AbortController | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current?.abort();
      playback.pause(playbackOwner);
      if (temporaryAudio.current) void deleteQueuedAudio(temporaryAudio.current);
    };
  }, [playback, playbackOwner]);
  async function play(kind: 'original' | 'debrief') {
    if (playing || playback.getOwner() === playbackOwner) { request.current?.abort(); playback.pause(playbackOwner); return; }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    try {
      let uri: string;
      if (kind === 'original' && session.localUri) {
        const decrypted = await decryptRecordingToCache(session.localUri, session.accountId, session.id);
        uri = decrypted.uri;
        if (decrypted.temporary) {
          if (!mounted.current || controller.signal.aborted) { await deleteQueuedAudio(decrypted.uri); return; }
          temporaryAudio.current = decrypted.uri;
        }
      } else {
        uri = await getAudioUrl(session.accountId, session.jobId ?? session.id, kind, controller.signal);
      }
      if (!mounted.current || controller.signal.aborted) return;
      const started = await playback.playAfter(playbackOwner, async () => uri);
      if (started && mounted.current && !controller.signal.aborted) setMessage('');
    } catch (cause) {
      if (mounted.current && !controller.signal.aborted) setMessage(cause instanceof Error ? cause.message : 'Audio could not be played.');
    } finally {
      if (mounted.current && request.current === controller) request.current = null;
    }
  }
  async function retry() {
    try {
      if (session.jobId && session.processingState === 'retryable_error') await retryProcessing(session);
      else await drainRecordingQueue(session.accountId);
      setMessage('Retry queued. Status will refresh automatically.'); onChange();
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Retry could not be started.'); }
  }
  function confirmDelete() {
    Alert.alert('Delete this recording?', 'The original audio, transcript, coaching and spoken debrief will be removed from Ari storage.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => { void removeRecording(session).then(onChange).catch(cause => setMessage(cause instanceof Error ? cause.message : 'Deletion failed.')); } },
    ]);
  }
  function showMore() {
    const actions = [
      { text: 'Cancel', style: 'cancel' as const },
      ...((session.uploadState === 'pending' || session.uploadState === 'upload_retryable' || session.processingState === 'retryable_error') ? [{ text: 'Retry upload or processing', onPress: () => { void retry(); } }] : []),
      { text: 'Delete recording', style: 'destructive' as const, onPress: confirmDelete },
    ];
    Alert.alert('Recording options', 'Manage this saved session.', actions);
  }
  const coaching = session.coaching;
  return <View style={historyMode ? styles.historyRecording : styles.emptySection}>
    {historyMode && <View style={styles.historyRecordingHeader}><Pressable accessibilityRole="button" accessibilityLabel={`Show recording details from ${formatActivityDate(session.createdAt)}`} accessibilityState={{ expanded }} onPress={() => setExpanded(value => !value)} style={styles.historyRecordingToggle}><Ionicons name="mic-outline" size={19} color={colors.goldBright} /><View style={styles.recordingSummary}><Text numberOfLines={1} style={styles.cardTitle}>Sales recording</Text><Text numberOfLines={1} style={styles.historyRecordingDate}>{session.audioScope === 'synthetic' ? 'Synthetic test' : 'Unverified legacy audio'} · {formatActivityDate(session.createdAt)} · {Math.floor(session.durationMs / 60000)}:{String(Math.floor(session.durationMs / 1000) % 60).padStart(2, '0')}</Text></View></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Recording options" onPress={showMore} style={styles.recordingOverflow}><Ionicons name="ellipsis-horizontal" size={22} color={colors.muted} /></Pressable></View>}
    {(!historyMode || expanded) && <View style={historyMode ? styles.historyRecordingDetails : undefined}>
    {!historyMode && <Text style={styles.cardTitle}>Recording · {Math.floor(session.durationMs / 60000)}:{String(Math.floor(session.durationMs / 1000) % 60).padStart(2, '0')}</Text>}
    <Text style={styles.cardBody}>Upload: {humanizeSyncState(session.uploadState)} · Processing: {humanizeDisposition(session.processingState)}</Text>
    <Pressable accessibilityRole="button" onPress={() => void play('original')} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>{playing ? 'Pause audio' : 'Play original recording'}</Text></Pressable>
    {session.processingState === 'complete' && <Pressable accessibilityRole="button" onPress={() => void play('debrief')} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Play spoken coaching</Text></Pressable>}
    {session.transcript && <><Text style={styles.subsection}>Transcript</Text><Text style={styles.cardBody}>{session.transcript}</Text>{session.transcriptSegments?.map((segment, index) => <Text key={`${segment.startMs}-${index}`} style={styles.caption}>{timestamp(segment.startMs)} · {segment.speaker}: {segment.text}</Text>)}</>}
    {coaching && <><Text style={styles.subsection}>Coaching from conversation evidence</Text>{typeof coaching.summary === 'string' && <Text style={styles.cardBody}>{coaching.summary}</Text>}{renderCoachingList('Strengths', coaching.strengths, false, styles)}{renderCoachingList('Improvement opportunities', coaching.weaknesses, false, styles)}{renderCoachingList('Objections', coaching.objections, false, styles)}{renderCoachingList('Actionable coaching', coaching.coaching, false, styles)}{renderCoachingList('Timestamped evidence', coaching.evidence, true, styles)}</>}
    {session.lastError && <Text style={styles.errorText}>{session.lastError}</Text>}
    {message ? <Text accessibilityLiveRegion="polite" style={styles.caption}>{message}</Text> : null}
    {!historyMode && (session.uploadState === 'pending' || session.uploadState === 'upload_retryable' || session.processingState === 'retryable_error') && <Pressable accessibilityRole="button" onPress={() => void retry()} style={styles.secondaryButton}><Text style={styles.secondaryButtonText}>Retry upload or processing</Text></Pressable>}
    {!historyMode && <Pressable accessibilityRole="button" onPress={confirmDelete} style={styles.secondaryButton}><Text style={[styles.secondaryButtonText, { color: '#E6A39B' }]}>Delete session and cloud data</Text></Pressable>}
    </View>}
  </View>;
}
function timestamp(milliseconds: number) { const total = Math.max(0, Math.floor(milliseconds / 1000)); return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`; }
function renderCoachingList(title: string, value: unknown, evidence = false, styles: ReturnType<typeof useStyles>) {
  if (!Array.isArray(value) || value.length === 0) return null;
  return <View><Text style={styles.cardTitle}>{title}</Text>{value.map((item, index) => {
    const text = typeof item === 'string' ? item : evidence && item && typeof item === 'object' ? `${timestamp(Number((item as { startMs: number }).startMs))} · “${String((item as { quote: string }).quote)}” — ${String((item as { insight: string }).insight)}` : JSON.stringify(item);
    return <Text key={`${title}-${index}`} style={styles.cardBody}>• {text}</Text>;
  })}</View>;
}
function EmptySection({ title }: { title: string }) { const styles = useStyles(); return <View style={styles.emptySection}><Text style={styles.subsection}>{title}</Text><Text style={styles.emptyText}>Available when authorized evidence is present.</Text></View>; }
function SettingRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) { const styles = useStyles(); const { colors } = useTheme(); return <View style={styles.settingRow}><Text style={styles.cardTitle}>{label}</Text><Switch accessibilityLabel={label} accessibilityRole="switch" value={value} onValueChange={onChange} trackColor={{ false: colors.line, true: colors.goldMuted }} thumbColor={value ? colors.cream : colors.muted} /></View>; }
function ThemeModeRow({ value, onChange }: { value: AppearanceMode; onChange: (value: AppearanceMode) => void }) {
  const styles = useStyles();
  return <View style={styles.themeModeWrap}><Text style={styles.cardTitle}>Appearance</Text><View accessibilityRole="radiogroup" style={styles.themeChoices}>{(['light', 'dark', 'system'] as const).map(mode => <Pressable key={mode} accessibilityRole="radio" accessibilityLabel={`${mode[0].toUpperCase()}${mode.slice(1)} appearance`} accessibilityState={{ selected: value === mode }} onPress={() => onChange(mode)} style={[styles.themeChoice, value === mode && styles.themeChoiceSelected]}><Text style={[styles.themeChoiceText, value === mode && styles.themeChoiceTextSelected]}>{mode[0].toUpperCase()}{mode.slice(1)}</Text><View style={[styles.themePreview, mode === 'light' ? styles.themePreviewLight : styles.themePreviewDark]}><View style={styles.themePreviewOrb} /><View style={[styles.themePreviewLine, mode === 'light' && styles.themePreviewLineLight]} /></View></Pressable>)}</View></View>;
}
function IntensityRow({ value, onChange }: { value: 'low' | 'medium' | 'high'; onChange: (value: 'low' | 'medium' | 'high') => void }) { const styles = useStyles(); const next = value === 'low' ? 'medium' : value === 'medium' ? 'high' : 'low'; return <Pressable accessibilityRole="button" accessibilityLabel={`Particle intensity ${value}. Change to ${next}`} onPress={() => onChange(next)} style={styles.settingRow}><Text style={styles.cardTitle}>Particle intensity</Text><Text style={styles.goldText}>{humanizeDisposition(value)}</Text></Pressable>; }

function useStyles() { const { colors } = useTheme(); return useMemo(() => StyleSheet.create({
  today: { flex: 1 }, todayHidden: { display: 'none' },
  orbTools: { position: 'absolute', left: 16, right: 16, flexDirection: 'row', justifyContent: 'flex-end', zIndex: 2 },
  iconButton: { minHeight: 48, minWidth: 48, alignItems: 'center', justifyContent: 'center' },
  agentName: { color: colors.cream, fontSize: 24, fontWeight: '600', letterSpacing: 0.5, marginTop: 10, maxWidth: '85%' },
  history: { flex: 1, backgroundColor: colors.black, paddingHorizontal: 20, gap: 12 },
  historyHeader: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 10 },
  historyBack: { width: 42, minHeight: 48, alignItems: 'flex-start', justifyContent: 'center' },
  historyTitle: { flex: 1, color: colors.cream, fontSize: 30, lineHeight: 36, fontWeight: '700' },
  historySearchButton: { width: 44, minHeight: 48, alignItems: 'flex-end', justifyContent: 'center' },
  historySearchInput: { minHeight: 44, borderWidth: 1, borderColor: colors.line, borderRadius: 22, paddingHorizontal: 16, color: colors.cream },
  historySegments: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
  historySegment: { flex: 1, minHeight: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderWidth: 1, borderColor: colors.line, borderRadius: 24 },
  historySegmentSelected: { borderColor: colors.goldMuted },
  historySegmentText: { color: colors.muted, fontSize: 12, fontWeight: '600' },
  historySegmentTextSelected: { color: colors.goldBright },
  historyBody: { flex: 1, minHeight: 0 },
  historyScroll: { flex: 1 },
  historyScrollHidden: { display: 'none' },
  historyScrollContent: { paddingTop: 10, paddingBottom: 28 },
  newConversation: { minHeight: 44, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 15, borderWidth: 1, borderColor: colors.goldMuted, borderRadius: 24 },
  newConversationText: { color: colors.goldBright, fontSize: 13, fontWeight: '600' },
  conversationEmpty: { minHeight: 260, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 12 },
  conversationEmptyTitle: { color: colors.cream, fontSize: 18, lineHeight: 24, fontWeight: '600', textAlign: 'center' },
  conversationEmptyCopy: { maxWidth: 320, color: colors.muted, fontSize: 13, lineHeight: 20, textAlign: 'center' },
  historyRecording: { borderBottomWidth: 1, borderBottomColor: colors.line, paddingVertical: 8 },
  historyRecordingHeader: { minHeight: 54, flexDirection: 'row', alignItems: 'center' },
  historyRecordingToggle: { flex: 1, minWidth: 0, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12 },
  recordingSummary: { flex: 1, minWidth: 0 },
  historyRecordingDate: { color: colors.muted, fontSize: 11, marginTop: 4 },
  recordingOverflow: { width: 42, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  historyRecordingDetails: { paddingBottom: 10 },
  renameInput: { color: colors.cream, minHeight: 52, borderRadius: 14, borderColor: colors.line, borderWidth: 1, paddingHorizontal: 14 },
  screen: { flex: 1, backgroundColor: colors.background }, content: { padding: 20, paddingTop: 58 }, center: { flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center', padding: 30 }, authLogo: { width: 116, height: 116, borderRadius: 30, marginBottom: 18 }, eyebrow: { color: colors.gold, fontSize: 11, letterSpacing: 2.4, fontWeight: '700' }, title: { color: colors.cream, fontSize: 30, lineHeight: 36, textAlign: 'center', fontWeight: '600', marginTop: 14 }, subtitle: { color: colors.muted, fontSize: 15, lineHeight: 23, textAlign: 'center', marginTop: 12, maxWidth: 310 }, heading: { color: colors.cream, fontSize: 23, fontWeight: '600', marginTop: 6 }, headerIdentity: { flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 1, minWidth: 0 }, headerCopy: { flexShrink: 1, minWidth: 0 }, headerLogo: { width: 34, height: 34, borderRadius: 10 }, topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }, statusPill: { flexShrink: 0, flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 10 }, statusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.success, marginRight: 6 }, statusText: { color: colors.muted, fontSize: 10 }, orbStage: { flex: 1, alignItems: 'center', justifyContent: 'center' }, orbStatus: { color: colors.muted, fontSize: 15, letterSpacing: 0.4, marginTop: 8, textAlign: 'center' }, primaryButton: { backgroundColor: colors.buttonBackground, borderColor: colors.goldBorder, borderWidth: 1, paddingVertical: 14, paddingHorizontal: 19, borderRadius: 24, marginTop: 25 }, primaryButtonText: { color: colors.buttonText, fontWeight: '600', fontSize: 14 }, caption: { color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', marginTop: 16 }, metrics: { flexDirection: 'row', gap: 9, marginTop: 14 }, metric: { flex: 1, backgroundColor: colors.surface, borderRadius: 18, padding: 13, borderWidth: 1, borderColor: colors.line }, metricValue: { color: colors.cream, fontSize: 23, fontWeight: '600' }, metricLabel: { color: colors.muted, fontSize: 12, marginTop: 4 }, metricDelta: { color: colors.gold, fontSize: 10, marginTop: 10 }, sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 28, marginBottom: 12 }, sectionTitle: { color: colors.cream, fontSize: 17, fontWeight: '600' }, subsection: { color: colors.gold, fontSize: 10, letterSpacing: 1.5, textTransform: 'uppercase', marginTop: 22, marginBottom: 6 }, goldText: { color: colors.gold, fontSize: 12 }, card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceRaised, borderRadius: 20, padding: 14, borderWidth: 1, borderColor: colors.line }, cardIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised, marginRight: 12 }, cardTitle: { color: colors.cream, fontSize: 14, fontWeight: '500' }, cardBody: { color: colors.muted, fontSize: 13, lineHeight: 20, marginTop: 6, fontWeight: '400' }, cardAction: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.buttonBackground, borderWidth: 1, borderColor: colors.goldBorder, alignItems: 'center', justifyContent: 'center', marginLeft: 10 }, recordingBanner: { position: 'absolute', left: 14, right: 14, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, borderRadius: 24, borderWidth: 1, borderColor: colors.goldBorder, backgroundColor: colors.panel }, recordingDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.danger }, recordingBannerText: { color: colors.text, fontSize: 13, fontWeight: '500', flex: 1 }, recordingBannerAction: { color: colors.gold, fontSize: 12, fontWeight: '600' }, dock: { position: 'absolute', left: 12, right: 12, minHeight: 60, flexDirection: 'row', backgroundColor: colors.navigation, borderWidth: 1, borderColor: colors.line, borderRadius: 26, paddingVertical: 6, paddingHorizontal: 4 }, navItem: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 2 }, navItemActive: { backgroundColor: colors.surfaceRaised, borderRadius: 18 }, navLabel: { color: colors.muted, fontSize: 10, fontWeight: '500' }, navLabelActive: { color: colors.goldBright }, panel: { backgroundColor: colors.surface, borderRadius: 24, padding: 20, marginTop: 24, borderWidth: 1, borderColor: colors.line }, secondaryButton: { borderWidth: 1, borderColor: colors.goldBorder, backgroundColor: colors.buttonBackground, borderRadius: 22, paddingVertical: 12, alignItems: 'center', marginTop: 22 }, secondaryButtonText: { color: colors.buttonText, fontWeight: '500' }, timeline: { marginTop: 22, gap: 18 }, timelineRow: { flexDirection: 'row', gap: 12, minWidth: 0 }, timelineCopy: { flex: 1, minWidth: 0 }, timelineDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.gold, marginTop: 5 }, emptySection: { borderBottomWidth: 1, borderBottomColor: colors.line, paddingBottom: 10, marginTop: 6 }, emptyText: { color: colors.muted, fontSize: 12 }, errorText: { color: colors.danger, fontSize: 12, marginTop: 10 }, emptyRow: { backgroundColor: colors.surfaceRaised, padding: 14, borderRadius: 16, marginTop: 8 }, settingRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.line }, themeModeWrap: { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.line }, themeChoices: { flexDirection: 'row', gap: 8, marginTop: 10 }, themeChoice: { flex: 1, alignItems: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 14, padding: 8, gap: 8 }, themeChoiceSelected: { borderColor: colors.goldBorder }, themeChoiceText: { color: colors.muted, fontSize: 11, fontWeight: '400' }, themeChoiceTextSelected: { color: colors.gold, fontWeight: '600' }, themePreview: { width: '100%', height: 42, borderRadius: 8, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line }, themePreviewLight: { backgroundColor: '#F7F6F2' }, themePreviewDark: { backgroundColor: '#050505' }, themePreviewOrb: { width: 17, height: 17, borderRadius: 9, borderWidth: 1, borderColor: '#D5AF34', backgroundColor: '#0B0B0B' }, themePreviewLine: { position: 'absolute', bottom: 8, left: '25%', right: '25%', height: 2, backgroundColor: '#D5AF34' }, themePreviewLineLight: { backgroundColor: '#795A00' }
}), [colors]); }
