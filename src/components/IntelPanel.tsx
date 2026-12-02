import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image as CachedImage } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/preferences/AppearanceContext';
import { applyIntelAction, getIntelFeed, getIntelSources, refreshIntel, saveIntelPreferences, type IntelArticle, type IntelCategory, type IntelPreferences, type IntelSource } from '@/services/ariApi';
import { cacheIntelArticles, listCachedIntelArticles, listPendingIntelActions, loadLocalIntelPreferences, markIntelActionSynced, queueLocalIntelAction, saveLocalIntelPreferences } from '@/persistence/database';
import { isValidIntelArticle, rankCachedIntel } from '@/intel/ranking';

const categories: Array<{ id: IntelCategory; label: string }> = [
  { id: 'for-you', label: 'For You' }, { id: 'industry', label: 'Industry' }, { id: 'technology', label: 'Technology' },
  { id: 'sales', label: 'Sales' }, { id: 'local', label: 'Local' }, { id: 'business', label: 'Business' }, { id: 'health', label: 'Health' }, { id: 'personal', label: 'Personal' },
];
const emptyPreferences: IntelPreferences = { topics: [], publishers: [], timezone: 'UTC', briefingTime: '07:00', briefingEnabled: false };

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date) : 'Publication date unavailable';
}

function isIllustrativeIntelVisual(article: IntelArticle) {
  return article.visualType === 'licensed-topic-photography'
    || article.visualType === 'category-artwork'
    || article.imageContext === 'illustrative-topic'
    || article.imageProvenance === 'licensed-library';
}

export function IntelPanel({ accountId, offline, suggestedTopics = [] }: { accountId: string; offline: boolean; suggestedTopics?: string[] }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [category, setCategory] = useState<IntelCategory>('for-you');
  const [articles, setArticles] = useState<IntelArticle[]>([]);
  const [sources, setSources] = useState<IntelSource[]>([]);
  const [preferences, setPreferences] = useState<IntelPreferences>(emptyPreferences);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [tuning, setTuning] = useState(false);
  const [selected, setSelected] = useState<IntelArticle | null>(null);
  const [notice, setNotice] = useState('');
  const [feedFetchedAt, setFeedFetchedAt] = useState<string | null>(null);
  const loadGeneration = useRef(0);
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const load = useCallback(async (nextCategory: IntelCategory, userRefresh = false) => {
    const generation = ++loadGeneration.current;
    const isCurrent = () => loadGeneration.current === generation;
    if (userRefresh) setRefreshing(true);
    try {
      const feed = await getIntelFeed(accountId, nextCategory);
      if (!isCurrent()) return;
      const validArticles = feed.articles.filter(isValidIntelArticle);
      await cacheIntelArticles(accountId, validArticles);
      if (!isCurrent()) return;
      setArticles(validArticles); setSources(feed.sources); setPreferences(feed.preferences);
      await saveLocalIntelPreferences(accountId, feed.preferences);
      setSavedIds(feed.savedIds); setFeedback(feed.feedback); setFeedFetchedAt(feed.fetchedAt); setNotice('');
      const pending = await listPendingIntelActions(accountId);
      for (const item of pending) {
        try { await applyIntelAction(accountId, item.action); await markIntelActionSynced(accountId, item.key); }
        catch { break; }
      }
    } catch (error) {
      const [cached, localPreferences] = await Promise.all([listCachedIntelArticles(accountId), loadLocalIntelPreferences(accountId)]);
      if (!isCurrent()) return;
      setArticles(cached.filter(isValidIntelArticle));
      if (localPreferences) setPreferences(localPreferences);
      setSources([]);
      setNotice(cached.length ? 'Offline · showing stories previously retrieved by Ari.' : 'Connect an authorized Ari backend to retrieve current stories. No sample articles are shown.');
      try { setSources(await getIntelSources(accountId)); } catch { /* The feed stays honest when the API is unreachable. */ }
      if (!cached.length && error instanceof Error) setNotice('Ari Intel is not connected to a research service. No sample articles are shown.');
    } finally { if (isCurrent()) { setLoading(false); setRefreshing(false); } }
  }, [accountId]);

  useEffect(() => { setLoading(true); void load(category); return () => { loadGeneration.current += 1; }; }, [accountId, category, load]);

  const shown = useMemo(() => rankCachedIntel(articles, preferences, category, savedIds, feedback), [articles, preferences, category, savedIds, feedback]);
  const topicOptions = useMemo(() => [...new Set([...suggestedTopics, ...sources.flatMap(source => source.topics)])].slice(0, 24), [sources, suggestedTopics]);

  async function refreshSources() {
    setRefreshing(true); setNotice('Checking configured public sources…');
    try {
      const result = await refreshIntel(accountId);
      await load(category);
      const unavailable = Object.values(result.sources).filter(source => source.state !== 'available').length;
      if (unavailable) setNotice(`${result.articleCount} real stories cached · ${unavailable} source${unavailable === 1 ? '' : 's'} unavailable. The available source status is shown below.`);
      else setNotice(`${result.articleCount} real stories cached from curated publishers.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Research refresh failed. Previously cached stories remain available.');
    } finally { setRefreshing(false); }
  }

  async function persistPreferences(next: IntelPreferences) {
    setPreferences(next); await saveLocalIntelPreferences(accountId, next);
    try { const synced = await saveIntelPreferences(accountId, next); setPreferences(synced); await saveLocalIntelPreferences(accountId, synced); setNotice('Your feed preferences are synced to your Ari account.'); }
    catch { setNotice('Preferences are saved on this device. Account sync will retry when an authorized backend is available.'); }
  }

  async function toggleTopic(topic: string) {
    const topics = preferences.topics.includes(topic) ? preferences.topics.filter(value => value !== topic) : [...preferences.topics, topic].slice(0, 25);
    await persistPreferences({ ...preferences, topics });
  }

  async function togglePublisher(source: IntelSource) {
    const publishers = preferences.publishers.includes(source.id) ? preferences.publishers.filter(value => value !== source.id) : [...preferences.publishers, source.id].slice(0, 20);
    await persistPreferences({ ...preferences, publishers });
  }

  async function applyAction(article: IntelArticle, action: 'save' | 'feedback' | 'follow-topic', value: boolean | string) {
    const queued = { articleId: article.id, action, value };
    await queueLocalIntelAction(accountId, queued);
    if (action === 'save') setSavedIds(current => value === true ? [...new Set([...current, article.id])] : current.filter(id => id !== article.id));
    if (action === 'feedback') setFeedback(current => ({ ...current, [article.id]: String(value) }));
    if (action === 'follow-topic' && typeof value === 'string') setPreferences(current => ({ ...current, topics: [...new Set([...current.topics, value])].slice(0, 25) }));
    try {
      const state = await applyIntelAction(accountId, queued);
      await markIntelActionSynced(accountId, `${article.id}:${action}`);
      setSavedIds(state.savedIds); setFeedback(state.feedback); setPreferences(state.preferences);
      setNotice('Your article action is synced.');
    } catch { setNotice(action === 'save' ? 'Saved on this device. Account sync is pending.' : 'Your feedback is saved on this device. Account sync is pending.'); }
  }

  async function openStory(article: IntelArticle) {
    setSelected(article);
  }

  const lead = shown[0];
  const rest = shown.slice(1);
  return <View style={styles.root}>
    <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 132 }]} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refreshSources()} tintColor={colors.gold} colors={[colors.gold]} />} showsVerticalScrollIndicator={false}>
      <View style={styles.titleRow}><View><Text style={styles.overline}>ARI INTEL</Text><Text style={styles.title}>Stay curious.</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Personalize Intel" onPress={() => setTuning(true)} style={styles.tuneButton}><Ionicons name="options-outline" size={18} color={colors.gold} /><Text style={styles.tuneText}>Tune</Text></Pressable></View>
      <Text style={styles.subtitle}>Real reporting from curated sources, organized around your interests.</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.categoryRow, { paddingLeft: Math.max(16, width * 0.045), paddingRight: Math.max(20, width * 0.06) }]}>{categories.map(item => <Pressable key={item.id} accessibilityRole="tab" accessibilityState={{ selected: category === item.id }} onPress={() => setCategory(item.id)} style={[styles.categoryPill, category === item.id && styles.categoryPillActive]}><Text numberOfLines={2} style={[styles.categoryText, category === item.id && styles.categoryTextActive]}>{item.label}</Text></Pressable>)}</ScrollView>

      <View style={styles.briefing}><View style={styles.briefingIcon}><Ionicons name="sunny-outline" size={20} color={colors.gold} /></View><View style={styles.briefingCopy}><Text style={styles.briefingTitle}>Morning intelligence</Text><Text style={styles.briefingText}>A narrated, personalized briefing is not available yet. This feed shows only source-verified stories.</Text></View></View>
      {!preferences.topics.length && category === 'for-you' && <View style={styles.discover}><Text style={styles.discoverTitle}>Make this yours</Text><Text style={styles.discoverCopy}>Select topics to rank stories on this device. Your selections are not sent to news publishers.</Text><View style={styles.topicRow}>{topicOptions.slice(0, 8).map(topic => <Pressable key={topic} onPress={() => void toggleTopic(topic)} style={styles.topicChip}><Ionicons name="add" size={14} color={colors.gold} /><Text style={styles.topicText}>{topic}</Text></Pressable>)}</View></View>}

      {notice ? <Text accessibilityLiveRegion="polite" style={styles.notice}>{notice}</Text> : null}
      {loading && !articles.length ? <View style={styles.loading}><ActivityIndicator color={colors.gold} /><Text style={styles.muted}>Loading retrieved Intel…</Text></View> : shown.length === 0 ? <View style={styles.empty}><Ionicons name="newspaper-outline" size={34} color={colors.purple} /><Text style={styles.emptyTitle}>{loading ? 'Checking your feed' : category === 'local' ? 'Local sources are not configured' : `No ${categories.find(item => item.id === category)?.label.toLowerCase()} stories yet`}</Text><Text style={styles.emptyCopy}>{sources.length ? 'The configured feeds have no matching recent stories. Refresh to check publishers again.' : 'Ari will show articles only after it can retrieve them from a configured public source.'}</Text><Pressable disabled={refreshing} onPress={() => void refreshSources()} style={styles.outlineButton}><Text style={styles.outlineButtonText}>{refreshing ? 'Refreshing…' : 'Refresh sources'}</Text></Pressable></View> : <>
        {lead && <Pressable accessibilityRole="button" accessibilityLabel={`Open story: ${lead.title}`} onPress={() => void openStory(lead)} style={styles.lead}>
          {lead.imageUrl ? <View style={[styles.leadImageStage, { height: Math.min(286, Math.max(190, width * 0.58)) }]}><IntelImage uri={lead.imageUrl} cacheId={lead.imageCacheId} cacheAllowed={lead.imageCacheAllowed === true} alt={lead.imageAlt ?? `${lead.publisher}: ${lead.title}`} category={lead.categories[0]} style={styles.leadImage} /><View style={styles.imageShade}><Text style={styles.leadKicker}>{lead.categories[0]?.toUpperCase() ?? 'NEWS'}</Text><Text numberOfLines={3} style={styles.leadImageTitle}>{lead.title}</Text>{isIllustrativeIntelVisual(lead) && lead.imageAttribution ? <Text numberOfLines={1} style={styles.imageCredit}>Illustrative topic photo · {lead.imageAttribution}{lead.imageLicense ? ` · ${lead.imageLicense}` : ''}</Text> : !isIllustrativeIntelVisual(lead) && lead.imageAttribution ? <Text numberOfLines={1} style={styles.imageCredit}>Image: {lead.imageAttribution}</Text> : null}</View></View> : <View style={[styles.leadFallback, { minHeight: Math.min(286, Math.max(190, width * 0.58)) }]}><FallbackArtwork category={lead.visualFallbackCategory ?? lead.categories[0]} label={lead.visualFallbackLabel ?? 'Illustrative category artwork · not article photography'} style={StyleSheet.absoluteFill} /><View style={styles.imageShade}><Text style={styles.leadKicker}>{lead.categories[0]?.toUpperCase() ?? 'NEWS'}</Text><Text numberOfLines={3} style={styles.leadImageTitle}>{lead.title}</Text></View></View>}
          <View style={styles.leadMeta}><Text style={styles.publisher}>{lead.publisher} · {dateLabel(lead.publishedAt)}</Text><Text numberOfLines={3} style={styles.leadDescription}>{lead.description || 'Open the publisher’s report for the full story.'}</Text><Text style={styles.reason}>{lead.relevanceReason}</Text></View>
        </Pressable>}
        {rest.map(article => <Pressable key={article.id} accessibilityRole="button" onPress={() => void openStory(article)} style={styles.storyRow}>
          {article.imageUrl ? <IntelImage uri={article.imageUrl} cacheId={article.imageCacheId} cacheAllowed={article.imageCacheAllowed === true} alt={article.imageAlt ?? `${article.publisher}: ${article.title}`} category={article.categories[0]} style={styles.thumb} /> : <FallbackArtwork category={article.visualFallbackCategory ?? article.categories[0]} label={article.visualFallbackLabel ?? `${article.categories[0] ?? 'News'} category illustration, not article photography`} style={styles.thumbFallback} />}
          <View style={styles.storyCopy}><Text style={styles.storyCategory}>{article.categories[0]?.toUpperCase() ?? 'REPORTING'}</Text><Text numberOfLines={3} style={styles.storyTitle}>{article.title}</Text><Text style={styles.publisher}>{article.publisher} · {dateLabel(article.publishedAt)}</Text>{isIllustrativeIntelVisual(article) && article.imageAttribution ? <Text numberOfLines={1} style={styles.imageCreditSmall}>Illustrative · {article.imageAttribution}{article.imageLicense ? ` · ${article.imageLicense}` : ''}</Text> : null}<Text numberOfLines={1} style={styles.reason}>{article.relevanceReason}</Text></View>
        </Pressable>)}
      </>}
      {!!feedFetchedAt && <Text style={styles.footer}>Source feeds checked {dateLabel(feedFetchedAt)} · Ranking: {preferences.topics.length || preferences.publishers.length ? 'your interests and freshness' : 'freshness'}{offline ? ' · offline' : ''}</Text>}
      {sources.length > 0 && <View style={styles.sources}><Text style={styles.sourcesTitle}>Configured publishers</Text>{sources.map(source => <View key={source.id} style={styles.sourceRow}><Text style={styles.sourceName}>{source.publisher}</Text><Text style={styles.sourceStatus}>{source.status === 'available' ? `${source.articleCount ?? 0} stories` : source.status === 'unavailable' ? 'Unavailable' : 'Not checked'}</Text></View>)}</View>}
    </ScrollView>

    <Modal visible={selected !== null} animationType="slide" onRequestClose={() => setSelected(null)}>
      <View style={[styles.detailPage, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.detailHeader}><Pressable accessibilityRole="button" accessibilityLabel="Back to Intel" onPress={() => setSelected(null)} style={styles.back}><Ionicons name="arrow-back" size={23} color={colors.gold} /></Pressable><Text style={styles.detailHeaderTitle}>Story</Text><View style={{ width: 40 }} /></View>
        {selected && <ScrollView contentContainerStyle={styles.detailContent} showsVerticalScrollIndicator={false}>
        {selected.imageUrl ? <IntelImage uri={selected.imageUrl} cacheId={selected.imageCacheId} cacheAllowed={selected.imageCacheAllowed === true} alt={selected.imageAlt ?? `${selected.publisher}: ${selected.title}`} category={selected.categories[0]} style={[styles.detailImage, { height: Math.min(330, Math.max(210, (width - 40) * 0.62)) }]} /> : <FallbackArtwork category={selected.visualFallbackCategory ?? selected.categories[0]} label={selected.visualFallbackLabel ?? `${selected.categories[0] ?? 'News'} category illustration, not article photography`} style={[styles.detailImage, styles.detailImageFallback, { height: Math.min(330, Math.max(210, (width - 40) * 0.62)) }]} />}
          <Text style={styles.storyCategory}>{selected.categories[0]?.toUpperCase() ?? 'REPORTING'}</Text>
          <Text accessibilityRole="header" style={styles.detailTitle}>{selected.title}</Text>
          <Text style={styles.publisher}>{selected.publisher} · {dateLabel(selected.publishedAt)}</Text>
          {selected.imageAttribution ? <Text style={styles.imageCreditDetail}>{isIllustrativeIntelVisual(selected) ? 'Illustrative topic photography · ' : 'Image credit: '}{selected.imageAttribution}{selected.imageLicense ? ` · ${selected.imageLicense}` : ''} · <Text onPress={() => void Linking.openURL(selected.imageRightsUrl ?? selected.canonicalUrl)} style={styles.imageRightsLink}>Source and license</Text></Text> : null}
          <Text style={styles.reason}>{selected.relevanceReason}</Text>
          {selected.sourceExcerpt ? <><Text style={styles.sectionLabel}>Publisher description</Text><Text style={styles.detailDescription}>{selected.sourceExcerpt}</Text></> : null}
          <View style={styles.truthBox}><Text style={styles.truthTitle}>Ari analysis</Text><Text style={styles.detailDescription}>AI summary and story-specific answers are unavailable. The text above is the publisher’s own description; Ari has not generated an analysis.</Text></View>
          <Pressable accessibilityRole="link" onPress={() => { const url = new URL(selected.canonicalUrl); if (url.protocol === 'https:') void Linking.openURL(url.toString()).catch(() => Alert.alert('Link unavailable', 'The publisher link could not be opened.')); }} style={styles.outlineButton}><Text style={styles.outlineButtonText}>Read at {selected.publisher}</Text><Ionicons name="open-outline" size={16} color={colors.gold} /></Pressable>
          <View style={styles.actionRow}><Pressable accessibilityRole="button" accessibilityState={{ selected: savedIds.includes(selected.id) }} onPress={() => void applyAction(selected, 'save', !savedIds.includes(selected.id))} style={styles.action}><Ionicons name={savedIds.includes(selected.id) ? 'bookmark' : 'bookmark-outline'} size={19} color={colors.gold} /><Text numberOfLines={2} style={styles.actionText}>{savedIds.includes(selected.id) ? 'Saved' : 'Save'}</Text></Pressable><Pressable accessibilityRole="button" onPress={() => { const topic = selected.topics[0]; if (topic) void applyAction(selected, 'follow-topic', topic); }} style={styles.action}><Ionicons name="add-circle-outline" size={19} color={colors.gold} /><Text numberOfLines={2} style={styles.actionText}>Follow topic</Text></Pressable><Pressable accessibilityRole="button" onPress={() => { void applyAction(selected, 'feedback', 'not-interested'); setSelected(null); }} style={styles.action}><Ionicons name="eye-off-outline" size={19} color={colors.gold} /><Text numberOfLines={2} style={styles.actionText}>Not interested</Text></Pressable></View>
          <Text style={styles.unavailableAction}>Listen with Ari and Ask Ari are unavailable until their providers can return verified results.</Text>
          <Text style={styles.sectionLabel}>Related stories</Text>{articles.filter(item => item.id !== selected.id && item.topics.some(topic => selected.topics.includes(topic))).slice(0, 3).map(item => <Pressable key={item.id} onPress={() => setSelected(item)} style={styles.related}><Text style={styles.relatedPublisher}>{item.publisher}</Text><Text style={styles.relatedTitle}>{item.title}</Text></Pressable>)}
        </ScrollView>}
      </View>
    </Modal>

    <Modal visible={tuning} animationType="slide" onRequestClose={() => setTuning(false)}>
      <View style={[styles.detailPage, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.detailHeader}><Pressable accessibilityRole="button" accessibilityLabel="Close personalization" onPress={() => setTuning(false)} style={styles.back}><Ionicons name="close" size={23} color={colors.gold} /></Pressable><Text style={styles.detailHeaderTitle}>Personalize Intel</Text><View style={{ width: 40 }} /></View>
        <ScrollView contentContainerStyle={styles.detailContent}>
          <Text style={styles.sectionLabel}>Topics</Text><Text style={styles.detailDescription}>Topics are matched locally against retrieved article text; Ari does not send them to publishers.</Text>
          <View style={styles.topicRow}>{topicOptions.map(topic => <Pressable key={topic} onPress={() => void toggleTopic(topic)} style={[styles.topicChip, preferences.topics.includes(topic) && styles.topicChipSelected]}><Text style={[styles.topicText, preferences.topics.includes(topic) && styles.topicTextSelected]}>{topic}</Text></Pressable>)}</View>
          <Text style={styles.sectionLabel}>Publishers</Text>{sources.map(source => <Pressable key={source.id} onPress={() => void togglePublisher(source)} style={styles.sourceChoice}><Text style={styles.sourceName}>{source.publisher}</Text><Ionicons name={preferences.publishers.includes(source.id) ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={preferences.publishers.includes(source.id) ? colors.gold : colors.muted} /></Pressable>)}
          <Pressable accessibilityRole="button" onPress={() => void persistPreferences({ ...emptyPreferences })} style={styles.reset}><Text style={styles.resetText}>Reset personalization</Text></Pressable>
        </ScrollView>
      </View>
    </Modal>
  </View>;
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    imageCredit: { color: '#FFFFFF', fontSize: 10, lineHeight: 14, marginTop: 7 }, imageCreditSmall: { color: colors.textSecondary, fontSize: 9, lineHeight: 13, marginTop: 3 }, imageCreditDetail: { color: colors.textSecondary, fontSize: 11, lineHeight: 16, marginTop: 5 }, imageRightsLink: { color: colors.gold, textDecorationLine: 'underline' }, detailImageFallback: { alignItems: 'center', justifyContent: 'center' }, leadFallback: { justifyContent: 'flex-end', overflow: 'hidden', backgroundColor: colors.panelRaised },
    root: { flex: 1, minHeight: 0 }, scrollContent: { paddingBottom: 40, paddingHorizontal: 18, alignSelf: 'center', width: '100%', maxWidth: 960 }, titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }, overline: { color: colors.gold, fontSize: 10, letterSpacing: 2, fontWeight: '600' }, title: { color: colors.text, fontSize: 29, lineHeight: 36, fontWeight: '700', marginTop: 5 }, subtitle: { color: colors.textSecondary, fontSize: 14, lineHeight: 21, marginTop: 7, maxWidth: 340 }, tuneButton: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: colors.goldBorder, backgroundColor: colors.buttonBackground, borderRadius: 20, paddingHorizontal: 13, paddingVertical: 9 }, tuneText: { color: colors.buttonText, fontSize: 12, fontWeight: '500' }, categoryRow: { gap: 8, paddingVertical: 16, alignItems: 'center' }, categoryPill: { width: 120, minHeight: 52, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderRadius: 24, borderWidth: 1, borderColor: colors.outline, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.surface }, categoryPillActive: { borderColor: colors.goldBorder, backgroundColor: colors.panelRaised }, categoryText: { width: '100%', color: colors.textSecondary, fontSize: 13, lineHeight: 20, textAlign: 'center', flexShrink: 1 }, categoryTextActive: { color: colors.gold, fontWeight: '600' }, briefing: { flexDirection: 'row', gap: 12, alignItems: 'center', padding: 14, backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.outline, marginBottom: 17 }, briefingIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panelRaised }, briefingCopy: { flex: 1 }, briefingTitle: { color: colors.text, fontSize: 14, fontWeight: '600' }, briefingText: { color: colors.textSecondary, fontSize: 12, lineHeight: 17, marginTop: 4 }, discover: { borderLeftWidth: 2, borderLeftColor: colors.purple, paddingLeft: 13, marginBottom: 18 }, discoverTitle: { color: colors.text, fontSize: 15, fontWeight: '600' }, discoverCopy: { color: colors.textSecondary, fontSize: 12, lineHeight: 18, marginTop: 3 }, topicRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 9 }, topicChip: { flexDirection: 'row', alignItems: 'center', gap: 3, borderWidth: 1, borderColor: colors.outline, borderRadius: 16, paddingHorizontal: 10, paddingVertical: 7 }, topicChipSelected: { borderColor: colors.goldBorder, backgroundColor: colors.panelRaised }, topicText: { color: colors.textSecondary, fontSize: 11 }, topicTextSelected: { color: colors.gold }, notice: { color: colors.textSecondary, fontSize: 11, lineHeight: 16, marginBottom: 11 }, loading: { minHeight: 170, alignItems: 'center', justifyContent: 'center', gap: 10 }, muted: { color: colors.textSecondary, fontSize: 12 }, empty: { alignItems: 'center', paddingHorizontal: 24, paddingVertical: 34, borderTopWidth: 1, borderColor: colors.outline }, emptyTitle: { color: colors.text, fontSize: 17, fontWeight: '600', marginTop: 12, textAlign: 'center' }, emptyCopy: { color: colors.textSecondary, fontSize: 13, lineHeight: 20, textAlign: 'center', marginTop: 7 }, outlineButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, borderWidth: 1, borderColor: colors.goldBorder, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 11, marginTop: 16, alignSelf: 'flex-start' }, outlineButtonText: { color: colors.buttonText, fontSize: 14, lineHeight: 20, fontWeight: '500' }, lead: { borderRadius: 20, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.outline, marginBottom: 13 }, leadImageStage: { height: 250, justifyContent: 'flex-end', backgroundColor: colors.panelRaised, overflow: 'hidden' }, leadImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderTopLeftRadius: 19, borderTopRightRadius: 19 }, imageShade: { backgroundColor: 'rgba(0,0,0,0.58)', padding: 16 }, leadKicker: { color: colors.gold, fontSize: 10, fontWeight: '600', letterSpacing: 1.4, textTransform: 'uppercase' }, leadImageTitle: { color: '#FFFFFF', fontSize: 21, lineHeight: 27, fontWeight: '700', marginTop: 5 }, leadNoImage: { minHeight: 146, justifyContent: 'flex-end', padding: 18, backgroundColor: colors.panelRaised }, leadNoImageTitle: { color: colors.text, fontSize: 22, lineHeight: 28, fontWeight: '700', marginTop: 7 }, leadMeta: { padding: 15 }, publisher: { color: colors.textSecondary, fontSize: 11, lineHeight: 16 }, leadDescription: { color: colors.text, fontSize: 14, lineHeight: 21, marginTop: 9 }, reason: { color: colors.purple, fontSize: 11, lineHeight: 16, marginTop: 7 }, storyRow: { flexDirection: 'row', gap: 12, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: colors.outline, minHeight: 112 }, thumb: { width: 92, height: 92, borderRadius: 13, backgroundColor: colors.panelRaised }, thumbFallback: { width: 92, height: 92, borderRadius: 13, backgroundColor: colors.panelRaised, alignItems: 'center', justifyContent: 'center' }, storyCopy: { flex: 1, justifyContent: 'center' }, storyCategory: { color: colors.gold, fontSize: 9, letterSpacing: 1.1, fontWeight: '600' }, storyTitle: { color: colors.text, fontSize: 15, lineHeight: 20, fontWeight: '600', marginTop: 4 }, footer: { color: colors.textSecondary, fontSize: 10, marginTop: 15 }, sources: { marginTop: 23, borderTopWidth: 1, borderColor: colors.outline, paddingTop: 13 }, sourcesTitle: { color: colors.text, fontSize: 14, fontWeight: '600', marginBottom: 6 }, sourceRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 9, borderBottomWidth: 1, borderColor: colors.outline }, sourceName: { color: colors.text, fontSize: 13, flex: 1 }, sourceStatus: { color: colors.textSecondary, fontSize: 11 }, detailPage: { flex: 1, backgroundColor: colors.background }, detailHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 12, borderBottomWidth: 1, borderColor: colors.outline }, back: { width: 40, height: 40, justifyContent: 'center' }, detailHeaderTitle: { color: colors.text, fontSize: 17, fontWeight: '600' }, detailContent: { padding: 20, paddingBottom: 50 }, detailImage: { width: '100%', height: 250, borderRadius: 16, backgroundColor: colors.panelRaised, marginBottom: 18 }, detailTitle: { color: colors.text, fontSize: 25, lineHeight: 32, fontWeight: '700', marginTop: 8, marginBottom: 9 }, sectionLabel: { color: colors.gold, fontSize: 11, textTransform: 'uppercase', letterSpacing: 1.2, fontWeight: '600', marginTop: 22, marginBottom: 8 }, detailDescription: { color: colors.text, fontSize: 14, lineHeight: 22 }, truthBox: { borderLeftWidth: 2, borderColor: colors.purple, paddingLeft: 12, marginTop: 14 }, truthTitle: { color: colors.purple, fontSize: 13, fontWeight: '600', marginBottom: 5 }, actionRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'stretch', columnGap: 4, rowGap: 8, marginTop: 20 }, action: { alignItems: 'center', justifyContent: 'center', flexGrow: 1, flexBasis: 100, minWidth: 90, minHeight: 80, gap: 6, paddingHorizontal: 4, paddingVertical: 8 }, actionText: { width: '100%', flexShrink: 1, color: colors.textSecondary, fontSize: 14, lineHeight: 20, textAlign: 'center' }, unavailableAction: { color: colors.textSecondary, fontSize: 11, lineHeight: 17, marginTop: 13 }, related: { borderBottomWidth: 1, borderColor: colors.outline, paddingVertical: 11 }, relatedPublisher: { color: colors.purple, fontSize: 10 }, relatedTitle: { color: colors.text, fontSize: 13, lineHeight: 18, marginTop: 4 }, sourceChoice: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 13, borderBottomWidth: 1, borderColor: colors.outline }, reset: { alignSelf: 'flex-start', marginTop: 28, paddingVertical: 10 }, resetText: { color: colors.danger, fontSize: 13 },
  });
}

const categoryIcons: Record<string, keyof typeof Ionicons.glyphMap> = {
  technology: 'hardware-chip-outline', industry: 'cellular-outline', sales: 'chatbubbles-outline',
  business: 'briefcase-outline', health: 'medkit-outline', local: 'location-outline', personal: 'sparkles-outline', 'for-you': 'compass-outline',
};

function FallbackArtwork({ category, label, style }: { category?: string; label: string; style: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const icon = categoryIcons[category?.toLowerCase() ?? ''] ?? 'newspaper-outline';
  return <View accessible accessibilityRole="image" accessibilityLabel={label} style={[style, { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panelRaised }]}>
    <View pointerEvents="none" style={{ position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 1, borderColor: colors.goldBorder, opacity: 0.55 }} />
    <View pointerEvents="none" style={{ position: 'absolute', width: 104, height: 104, borderRadius: 52, borderWidth: 1, borderColor: colors.purple, opacity: 0.45 }} />
    <Ionicons name={icon} size={34} color={colors.purple} />
    <Text numberOfLines={2} style={{ color: colors.textSecondary, fontSize: 10, lineHeight: 14, textAlign: 'center', marginTop: 8, paddingHorizontal: 8 }}>Illustrative category artwork</Text>
  </View>;
}

function IntelImage({ uri, cacheId, cacheAllowed, alt, category, style }: { uri: string; cacheId?: string; cacheAllowed: boolean; alt: string; category?: string; style: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { setFailed(false); setLoaded(false); }, [uri]);
  useEffect(() => {
    if (!uri || loaded || failed) return;
    const timer = setTimeout(() => setFailed(true), 8_000);
    return () => clearTimeout(timer);
  }, [failed, loaded, uri]);
  return <View style={[style, { overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panelRaised }]}>
    {!failed && <CachedImage source={{ uri, ...(cacheAllowed && cacheId ? { cacheKey: cacheId } : {}) }} recyclingKey={cacheId ?? uri} cachePolicy={cacheAllowed ? 'disk' : 'memory'} contentFit="cover" transition={180} accessibilityLabel={alt} style={StyleSheet.absoluteFill} onLoad={() => setLoaded(true)} onError={() => setFailed(true)} />}
    {!loaded && !failed && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panelRaised }]}><ActivityIndicator size="small" color={colors.gold} /></View>}
    {(failed || !uri) && <FallbackArtwork category={category} label={`${category ?? 'News'} category illustration, not article photography`} style={StyleSheet.absoluteFill} />}
  </View>;
}
