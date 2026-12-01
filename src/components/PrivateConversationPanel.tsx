import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/preferences/AppearanceContext';
import { AriRequestError, cancelPrivateResponse, createPrivateConversation, deletePrivateConversation, getPrivateConversation, listPrivateConversations, retryPrivateMessage, sendPrivateMessage, newPrivateMessageKey, updatePrivateConversation, type PrivateConversation } from '@/services/ariApi';

export function ConversationHistoryList({ accountId, onNew, onOpen }: { accountId: string; onNew: () => void; onOpen: (id: string) => void }) {
  const { colors } = useTheme();
  const [items, setItems] = useState<PrivateConversation[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  useEffect(() => {
    let active = true;
    void listPrivateConversations(accountId).then(value => { if (active) { setItems(value.filter(item => item.lastMessage !== '' || item.pinned || item.titleSource !== 'pending')); setError(null); } }, reason => { if (active) setError(reason instanceof Error ? reason.message : 'Connect the authenticated Ari service to view private conversations.'); });
    return () => { active = false; };
  }, [accountId, reload]);
  const mutate = async (id: string, action: 'pin' | 'archive' | 'delete' | 'rename') => {
    try {
      if (action === 'delete') await deletePrivateConversation(accountId, id);
      else if (action === 'rename') {
        const value = title.trim();
        if (!value) return;
        await updatePrivateConversation(accountId, id, { title: value });
        setRenaming(null);
      } else {
        const item = items.find(conversation => conversation.id === id);
        if (item) await updatePrivateConversation(accountId, id, action === 'pin' ? { pinned: !item.pinned } : { archived: true });
      }
      setReload(value => value + 1);
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Conversation change could not be saved.'); }
  };
  const openActions = (item: PrivateConversation) => Alert.alert(item.title, 'Private conversation controls', [
    { text: item.pinned ? 'Unpin' : 'Pin', onPress: () => void mutate(item.id, 'pin') },
    { text: 'Rename', onPress: () => { setRenaming(item.id); setTitle(item.title); } },
    { text: 'Archive', onPress: () => void mutate(item.id, 'archive') },
    { text: 'Delete', style: 'destructive', onPress: () => Alert.alert('Delete conversation?', 'This permanently deletes its private messages.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Delete', style: 'destructive', onPress: () => void mutate(item.id, 'delete') }]) },
    { text: 'Cancel', style: 'cancel' },
  ]);
  return <View>
    <Pressable accessibilityRole="button" style={[styles.newButton, { borderColor: colors.goldMuted }]} onPress={onNew}><Ionicons name="add" size={18} color={colors.goldBright} /><Text style={[styles.newButtonText, { color: colors.goldBright }]}>New conversation</Text></Pressable>
    {error && <Text accessibilityRole="alert" style={[styles.notice, { color: colors.muted }]}>{error}</Text>}
    {items.length === 0 && !error && <View style={[styles.empty, { backgroundColor: colors.panel, borderColor: colors.line }]}><Ionicons name="chatbubble-ellipses-outline" size={30} color={colors.purpleMuted} /><Text style={[styles.emptyTitle, { color: colors.cream }]}>No private conversations yet</Text><Text style={[styles.emptyCopy, { color: colors.muted }]}>Your conversations with Ari remain separate from work recordings and personal memory.</Text></View>}
    {renaming && <View style={styles.renameRow}><TextInput accessibilityLabel="Conversation title" maxLength={100} value={title} onChangeText={setTitle} placeholder="Conversation title" placeholderTextColor={colors.muted} style={[styles.input, { borderColor: colors.line, color: colors.cream }]} /><Pressable accessibilityRole="button" onPress={() => void mutate(renaming, 'rename')}><Text style={{ color: colors.goldBright }}>Save</Text></Pressable><Pressable accessibilityRole="button" onPress={() => setRenaming(null)}><Text style={{ color: colors.muted }}>Cancel</Text></Pressable></View>}
    {items.map(item => <View key={item.id} style={[styles.row, { borderBottomColor: colors.line }]}><Pressable accessibilityRole="button" style={styles.rowMain} onPress={() => onOpen(item.id)}><Ionicons name="chatbubble-outline" size={19} color={colors.goldBright} /><View style={styles.rowText}><Text numberOfLines={1} style={[styles.rowTitle, { color: colors.cream }]}>{item.pinned ? '⌖  ' : ''}{item.title}</Text><Text numberOfLines={1} style={[styles.rowPreview, { color: colors.muted }]}>{item.lastMessage || 'No messages yet'} · {formatDate(item.updatedAt)}</Text></View></Pressable><Pressable accessibilityRole="button" accessibilityLabel={`More options for ${item.title}`} onPress={() => openActions(item)} style={styles.more}><Ionicons name="ellipsis-vertical" size={20} color={colors.muted} /></Pressable></View>)}
  </View>;
}

export function PrivateConversationPanel({ accountId, conversationId, onClose }: { accountId: string; conversationId?: string; onClose: () => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [conversation, setConversation] = useState<PrivateConversation | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const pendingMessage = useRef<{ text: string; key: string } | undefined>(undefined);
  const [loadRevision, setLoadRevision] = useState(0);
  const [retryBlocked, setRetryBlocked] = useState(false);
  const loading = Boolean(conversationId && !conversation && !error);
  useEffect(() => {
    if (!conversationId) return;
    let active = true;
    void getPrivateConversation(accountId, conversationId).then(value => { if (active) { setConversation(value); setError(null); } }, reason => { if (active) setError(reason instanceof Error ? reason.message : 'Conversation could not be opened.'); });
    return () => { active = false; };
  }, [accountId, conversationId, loadRevision]);
  const submit = async () => {
    const text = draft.trim();
    if (!text || inFlight.current || (conversationId && !conversation)) return;
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setRetryBlocked(false);
    let current = conversation;
    try {
      if (!current) {
        current = await createPrivateConversation(accountId);
        setConversation(current);
      }
      const pending = pendingMessage.current?.text === text ? pendingMessage.current : { text, key: newPrivateMessageKey() };
      pendingMessage.current = pending;
      setConversation(await sendPrivateMessage(accountId, current.id, text, undefined, pending.key));
      pendingMessage.current = undefined;
      setDraft('');
    } catch (reason) {
      setRetryBlocked(reason instanceof AriRequestError && reason.status === 403);
      setError(reason instanceof Error ? reason.message : 'Ari could not send the message.');
      if (current) {
        try {
          const saved = await getPrivateConversation(accountId, current.id);
          setConversation(saved);
          const requestKey = pendingMessage.current?.key;
          if (requestKey && saved.messages?.some(message => message.idempotencyKey === requestKey)) {
            pendingMessage.current = undefined;
            setDraft('');
          }
        } catch { /* keep the draft and its request key */ }
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };
  const cancel = async () => {
    if (!conversation) return;
    try { await cancelPrivateResponse(accountId, conversation.id); }
    catch { setError('Cancellation could not reach the service.'); }
  };
  const retry = async () => {
    if (!conversation || inFlight.current || retryBlocked) return;
    inFlight.current = true;
    setBusy(true); setError(null);
    try { setConversation(await retryPrivateMessage(accountId, conversation.id)); }
    catch (reason) { setRetryBlocked(reason instanceof AriRequestError && [403, 409].includes(reason.status)); setError(reason instanceof Error ? reason.message : 'Ari could not retry the response.'); try { setConversation(await getPrivateConversation(accountId, conversation.id)); } catch { /* keep current */ } }
    finally { inFlight.current = false; setBusy(false); }
  };
  return <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={[styles.modal, { backgroundColor: colors.background, paddingTop: insets.top + 8, paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={[styles.modalHeader, { borderBottomColor: colors.line }]}><Pressable accessibilityRole="button" accessibilityLabel="Close private conversation" onPress={onClose} style={styles.back}><Ionicons name="arrow-back" size={24} color={colors.goldBright} /></Pressable><View style={{ flex: 1 }}><Text style={[styles.modalEyebrow, { color: colors.goldBright }]}>PRIVATE · TEXT</Text><Text numberOfLines={1} style={[styles.modalTitle, { color: colors.cream }]}>{conversation?.title ?? 'Talk with Ari'}</Text></View></View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.messageList} keyboardShouldPersistTaps="handled">
        {loading && <ActivityIndicator color={colors.goldBright} />}
        {conversation?.messages?.map(message => <View key={message.id} style={[styles.message, { backgroundColor: message.role === 'assistant' ? colors.panel : colors.surfaceRaised, borderColor: colors.line, alignSelf: message.role === 'assistant' ? 'flex-start' : 'flex-end' }]}><Text style={[styles.messageRole, { color: message.role === 'assistant' ? colors.goldBright : colors.purpleMuted }]}>{message.role === 'assistant' ? 'ARI' : 'YOU'}</Text><Text selectable style={[styles.messageText, { color: colors.cream }]}>{message.content}</Text>{message.provenance && <Text style={[styles.provenance, { color: colors.muted }]}>{message.provenance.provider}{message.provenance.model ? ` · ${message.provenance.model}` : ''}</Text>}</View>)}
        {busy && <Text accessibilityLiveRegion="polite" style={{ color: colors.muted }}>Ari is thinking…</Text>}
      </ScrollView>
      {error && <Text accessibilityRole="alert" style={[styles.notice, { color: colors.muted }]}>{error}</Text>}
      {error && conversationId && !conversation && <Pressable accessibilityRole="button" onPress={() => { setError(null); setLoadRevision(value => value + 1); }} style={[styles.cancelButton, { borderColor: colors.line }]}><Text style={{ color: colors.cream }}>Reload conversation</Text></Pressable>}
      {conversation?.generationState === 'retryable' && !retryBlocked && !busy && <Pressable accessibilityRole="button" onPress={() => void retry()} style={[styles.cancelButton, { borderColor: colors.line }]}><Text style={{ color: colors.cream }}>Retry response</Text></Pressable>}
      {busy && <Pressable accessibilityRole="button" onPress={() => void cancel()} style={[styles.cancelButton, { borderColor: colors.line }]}><Text style={{ color: colors.cream }}>Cancel response</Text></Pressable>}
      <View style={[styles.composer, { borderColor: colors.line }]}><TextInput accessibilityLabel="Message Ari privately" editable={!busy && (!conversationId || Boolean(conversation))} multiline maxLength={4000} value={draft} onChangeText={setDraft} onSubmitEditing={() => void submit()} placeholder="Talk with Ari privately" placeholderTextColor={colors.muted} style={[styles.input, { color: colors.cream }]} /><Pressable accessibilityRole="button" accessibilityLabel="Send private message" accessibilityState={{ disabled: !draft.trim() || busy || Boolean(conversationId && !conversation) }} disabled={!draft.trim() || busy || Boolean(conversationId && !conversation)} onPress={() => void submit()} style={[styles.send, { borderColor: colors.goldMuted, opacity: draft.trim() && !busy ? 1 : 0.45 }]}><Ionicons name="arrow-up" size={20} color={colors.goldBright} /></Pressable></View>
      <Text style={[styles.privacy, { color: colors.muted }]}>Private conversation · separate from work recordings. Responses require an available reasoning provider.</Text>
    </View>
    </KeyboardAvoidingView>;
}

function formatDate(value: string) { const date = new Date(value); return Number.isNaN(date.getTime()) ? 'Date unavailable' : date.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); }

const styles = StyleSheet.create({
  newButton: { minHeight: 46, borderWidth: 1, borderRadius: 24, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }, newButtonText: { fontSize: 15, fontWeight: '500' },
  empty: { minHeight: 210, borderWidth: 1, borderRadius: 22, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 10 }, emptyTitle: { fontSize: 18, fontWeight: '600', textAlign: 'center' }, emptyCopy: { fontSize: 14, lineHeight: 21, textAlign: 'center' }, notice: { paddingVertical: 16, textAlign: 'center', lineHeight: 21 },
  row: { minHeight: 68, flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth }, rowMain: { flex: 1, minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12 }, rowText: { flex: 1, gap: 5 }, rowTitle: { fontSize: 15, fontWeight: '500' }, rowPreview: { fontSize: 12 }, more: { width: 42, minHeight: 48, alignItems: 'center', justifyContent: 'center' }, renameRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 8 },
  modal: { flex: 1, paddingHorizontal: 18 }, modalHeader: { flexDirection: 'row', minHeight: 62, alignItems: 'center', gap: 10, borderBottomWidth: StyleSheet.hairlineWidth }, back: { width: 42, height: 48, justifyContent: 'center' }, modalEyebrow: { fontSize: 10, letterSpacing: 1.4, fontWeight: '600' }, modalTitle: { fontSize: 20, fontWeight: '600', marginTop: 2 }, messageList: { flexGrow: 1, paddingVertical: 18, gap: 12 }, message: { maxWidth: '90%', borderRadius: 18, borderWidth: 1, padding: 14 }, messageRole: { fontSize: 10, letterSpacing: 1.2, fontWeight: '700', marginBottom: 6 }, messageText: { fontSize: 16, lineHeight: 23 }, provenance: { fontSize: 10, marginTop: 9 }, errorRow: { flexDirection: 'row', gap: 12, alignItems: 'center', marginVertical: 8 }, error: { flex: 1, fontSize: 12, lineHeight: 17 }, cancelButton: { alignSelf: 'center', borderWidth: 1, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 9, marginBottom: 8 }, composer: { borderWidth: 1, borderRadius: 24, minHeight: 54, maxHeight: 130, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 6 }, input: { flex: 1, minHeight: 44, maxHeight: 118, fontSize: 16, paddingVertical: 10 }, send: { width: 42, height: 42, borderWidth: 1, borderRadius: 21, alignItems: 'center', justifyContent: 'center' }, privacy: { fontSize: 11, lineHeight: 15, textAlign: 'center', paddingTop: 8 },
});
