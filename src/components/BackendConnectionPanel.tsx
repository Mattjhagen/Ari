import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '@/preferences/AppearanceContext';
import { clearApiToken, getProviderCapabilities, hasBackendCredentials, loadApiBaseUrl, saveApiBaseUrl, saveApiToken, validateBackendSession } from '@/services/ariApi';

export function BackendConnectionPanel({ accountId, onConnected }: { accountId: string; onConnected?: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [baseUrl, setBaseUrl] = useState('');
  const [token, setToken] = useState('');
  const [connected, setConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('No cloud connection configured. Local recording and playback continue to work.');
  const [providerStatus, setProviderStatus] = useState('Provider readiness has not been checked.');
  useEffect(() => {
    let active = true;
    void loadApiBaseUrl().then(value => { if (active && value) setBaseUrl(value); });
    void hasBackendCredentials(accountId).then(async exists => {
      if (!exists) return;
      try {
        await validateBackendSession(accountId);
        const capabilityText = await summarizeProviderStatus(accountId);
        if (active) { setConnected(true); setMessage('Connected securely. Pending recordings will upload when online.'); setProviderStatus(capabilityText); }
      }
      catch (cause) { if (active) setMessage(cause instanceof Error ? cause.message : 'Reconnect the Ari backend session.'); }
    });
    return () => { active = false; };
  }, [accountId]);

  async function connect() {
    if (busy) return;
    setBusy(true); setMessage('Checking the account-scoped backend session…');
    try {
      const savedUrl = await saveApiBaseUrl(baseUrl);
      if (token.trim()) await saveApiToken(accountId, token);
      await validateBackendSession(accountId);
      const capabilityText = await summarizeProviderStatus(accountId);
      setBaseUrl(savedUrl); setToken(''); setConnected(true); setMessage('Connected securely. Pending recordings will upload when online.'); setProviderStatus(capabilityText); onConnected?.();
    } catch (cause) {
      setConnected(false); setMessage(cause instanceof Error ? cause.message : 'Backend connection failed.');
    } finally { setBusy(false); }
  }

  async function disconnect() {
    await clearApiToken(accountId); setConnected(false); setMessage('Disconnected. Local recordings remain available.');
  }

  return <View style={styles.wrap}>
    <Text style={styles.caption}>Use the HTTPS URL and short-lived Ari session token issued for this account. Tokens are stored in device secure storage. The local demo sign-in does not authorize cloud access.</Text>
    <TextInput accessibilityLabel="Ari backend HTTPS URL" autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://ari-api.example.com" placeholderTextColor={colors.muted} value={baseUrl} onChangeText={setBaseUrl} style={styles.input} />
    <TextInput accessibilityLabel="Ari backend session token" autoCapitalize="none" autoCorrect={false} secureTextEntry placeholder="Paste session token" placeholderTextColor={colors.muted} value={token} onChangeText={setToken} style={styles.input} />
    <Pressable accessibilityRole="button" disabled={busy || !baseUrl} onPress={() => void connect()} style={[styles.button, (busy || !baseUrl) && styles.disabled]}><Text style={styles.buttonText}>{busy ? 'Connecting…' : connected ? 'Refresh connection' : 'Connect Ari backend'}</Text></Pressable>
    {connected && <Pressable accessibilityRole="button" onPress={() => void disconnect()} style={styles.disconnect}><Text style={styles.caption}>Disconnect backend on this device</Text></Pressable>}
    <Text accessibilityLiveRegion="polite" style={styles.caption}>{message}</Text>
    {connected && <Text accessibilityLiveRegion="polite" style={styles.caption}>AI provider status · {providerStatus}</Text>}
  </View>;
}
async function summarizeProviderStatus(accountId: string) {
  try {
    const report = await getProviderCapabilities(accountId);
    if (!report.cloudRequestsEnabled) return 'Cloud requests are disabled by backend policy.';
    const selected = report.providers.filter(provider => provider.selected);
    if (!selected.length) return 'No AI provider is selected.';
    return selected.map(provider => `${provider.id}: ${provider.status.replaceAll('-', ' ')}`).join(' · ');
  } catch {
    return 'Unavailable from this backend version; live provider health is not verified.';
  }
}
function useStyles() { const { colors } = useTheme(); return useMemo(() => StyleSheet.create({ wrap: { gap: 10 }, caption: { color: colors.muted, fontSize: 12, lineHeight: 18 }, input: { minHeight: 48, color: colors.cream, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.black, borderRadius: 14, paddingHorizontal: 14 }, button: { minHeight: 46, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.buttonBackground, borderColor: colors.goldBorder, borderWidth: 1, borderRadius: 22, paddingHorizontal: 16 }, disabled: { opacity: .5 }, buttonText: { color: colors.buttonText, fontWeight: '500' }, disconnect: { minHeight: 40, alignItems: 'center', justifyContent: 'center' } }), [colors]); }
