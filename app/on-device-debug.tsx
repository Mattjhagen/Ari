import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/preferences/AppearanceContext';
import { analyzeSession, describeNativeFailure, isAvailable, summarize, transcribeFile } from '@/onDevice/ariOnDevice';
import { SYNTHETIC_MULTI_TURN_SALES_TRANSCRIPT, SYNTHETIC_SALES_TRANSCRIPT } from '@/onDevice/types';
import { resolveSyntheticFixtureUri } from '@/onDevice/syntheticFixture';
import type { OnDeviceAvailability, OnDeviceSessionAnalysis, OnDeviceSummary, OnDeviceTranscription } from '@/onDevice/types';
import { getResponsiveLayout } from '@/theme/responsive';
import { useWindowDimensions } from 'react-native';

export default function OnDeviceDebugScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { width, height, fontScale } = useWindowDimensions();
  const responsive = getResponsiveLayout(width, height, fontScale);
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [busy, setBusy] = useState<'availability' | 'transcribe' | 'summarize' | 'analyze' | null>(null);
  const [availability, setAvailability] = useState<OnDeviceAvailability | null>(null);
  const [transcription, setTranscription] = useState<OnDeviceTranscription | null>(null);
  const [summary, setSummary] = useState<OnDeviceSummary | null>(null);
  const [analysis, setAnalysis] = useState<OnDeviceSessionAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(kind: 'availability' | 'transcribe' | 'summarize' | 'analyze', work: () => Promise<void>) {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      await work();
    } catch (cause) {
      setError(describeNativeFailure(cause));
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={[styles.header, { paddingHorizontal: responsive.horizontalGutter }]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back to Settings" onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text accessibilityRole="header" style={styles.title}>On-device AI debug</Text>
      </View>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingHorizontal: responsive.horizontalGutter, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.body}>
          Development only. These checks stay on this iPhone. They do not call Groq or upload audio. The fixture is a synthetic spoken phrase, not customer audio.
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy !== null, busy: busy === 'availability' }}
          disabled={busy !== null}
          onPress={() => void run('availability', async () => { setAvailability(await isAvailable()); })}
          style={[styles.button, busy !== null && styles.disabled]}
        >
          <Text style={styles.buttonText}>{busy === 'availability' ? 'Checking…' : 'Check availability'}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy !== null, busy: busy === 'transcribe' }}
          disabled={busy !== null}
          onPress={() => void run('transcribe', async () => {
            const uri = await resolveSyntheticFixtureUri();
            setTranscription(await transcribeFile(uri, 'en-US'));
          })}
          style={[styles.button, busy !== null && styles.disabled]}
        >
          <Text style={styles.buttonText}>{busy === 'transcribe' ? 'Transcribing…' : 'Transcribe synthetic fixture'}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy !== null, busy: busy === 'summarize' }}
          disabled={busy !== null}
          onPress={() => void run('summarize', async () => {
            setSummary(await summarize(transcription?.text ?? SYNTHETIC_SALES_TRANSCRIPT));
          })}
          style={[styles.button, busy !== null && styles.disabled]}
        >
          <Text style={styles.buttonText}>{busy === 'summarize' ? 'Summarizing…' : 'Summarize transcript'}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: busy !== null, busy: busy === 'analyze' }}
          disabled={busy !== null}
          onPress={() => void run('analyze', async () => {
            setAnalysis(await analyzeSession(SYNTHETIC_MULTI_TURN_SALES_TRANSCRIPT));
          })}
          style={[styles.button, busy !== null && styles.disabled]}
        >
          <Text style={styles.buttonText}>{busy === 'analyze' ? 'Analyzing…' : 'Analyze multi-turn synthetic transcript'}</Text>
        </Pressable>
        {error ? <Text accessibilityLiveRegion="polite" style={styles.error}>{error}</Text> : null}
        {availability ? (
          <View style={styles.panel}>
            <Text style={styles.section}>Availability</Text>
            <Text style={styles.body}>Platform {availability.platform}{availability.osVersion ? ` · ${availability.osVersion}` : ''}</Text>
            <Text style={styles.body}>
              Speech · {availability.speech.available ? 'available' : 'unavailable'}
              {availability.speech.reason ? ` · ${availability.speech.reason.replaceAll('_', ' ')}` : ''}
            </Text>
            <Text style={styles.body}>{availability.speech.detail}</Text>
            {availability.speech.assetStatus ? <Text style={styles.body}>Speech asset · {availability.speech.assetStatus}</Text> : null}
            {availability.speech.preferredLocale ? <Text style={styles.body}>Preferred locale · {availability.speech.preferredLocale}</Text> : null}
            <Text style={styles.body}>
              Language model · {availability.languageModel.available ? 'available' : 'unavailable'}
              {availability.languageModel.reason ? ` · ${availability.languageModel.reason.replaceAll('_', ' ')}` : ''}
            </Text>
            <Text style={styles.body}>{availability.languageModel.detail}</Text>
            {availability.languageModel.contextSize ? <Text style={styles.body}>Context size · {availability.languageModel.contextSize} tokens</Text> : null}
          </View>
        ) : null}
        {transcription ? (
          <View style={styles.panel}>
            <Text style={styles.section}>Transcription</Text>
            <Text style={styles.body}>{transcription.provenance.engine} · {transcription.locale} · {transcription.durationMs} ms · {transcription.segments.length} segments</Text>
            <Text style={styles.body}>{transcription.text}</Text>
            {transcription.segments.map((segment, index) => (
              <Text key={`${segment.startMs}-${index}`} style={styles.body}>
                {segment.startMs}–{segment.endMs} ms · {segment.text}
              </Text>
            ))}
          </View>
        ) : null}
        {summary ? (
          <View style={styles.panel}>
            <Text style={styles.section}>Summary</Text>
            <Text style={styles.body}>{summary.provenance.engine} · {summary.chunkCount} chunk{summary.chunkCount === 1 ? '' : 's'}</Text>
            <Text style={styles.body}>{summary.summary}</Text>
            <Text style={styles.body}>Key points · {summary.keyPoints.length ? summary.keyPoints.join(' · ') : 'none returned'}</Text>
            <Text style={styles.body}>Objections · {summary.objections.length ? summary.objections.join(' · ') : 'none returned'}</Text>
            <Text style={styles.body}>Next steps · {summary.nextSteps.length ? summary.nextSteps.join(' · ') : 'none returned'}</Text>
          </View>
        ) : null}
        {analysis ? (
          <View style={styles.panel}>
            <Text style={styles.section}>Session analysis</Text>
            <Text style={styles.body}>{analysis.provenance.engine} · {analysis.chunkCount} chunk{analysis.chunkCount === 1 ? '' : 's'}{analysis.contextSize ? ` · ${analysis.contextSize} token context` : ''}</Text>
            <Text style={styles.body}>Outcome · {analysis.outcome.replaceAll('_', ' ')}</Text>
            <Text style={styles.body}>{analysis.summary}</Text>
            <Text style={styles.body}>Key points · {analysis.keyPoints.length ? analysis.keyPoints.join(' · ') : 'none returned'}</Text>
            <Text style={styles.body}>Objections · {analysis.objections.length ? analysis.objections.join(' · ') : 'none returned'}</Text>
            <Text style={styles.body}>Next steps · {analysis.nextSteps.length ? analysis.nextSteps.join(' · ') : 'none returned'}</Text>
            <Text style={styles.body}>Ungrounded quotes dropped · {analysis.droppedUngroundedQuotes}</Text>
            {analysis.coaching.map((item, index) => (
              <Text key={`coach-${index}`} style={styles.body}>
                {item.action} — {item.rationale}{item.evidenceQuote ? ` · “${item.evidenceQuote}”` : ' · no grounded quote'}
              </Text>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

function makeStyles(colors: ReturnType<typeof useTheme>['colors']) {
  return StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8, minHeight: 44 },
    back: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
    backText: { color: colors.goldBright, fontSize: 17, lineHeight: 22 },
    title: { flex: 1, color: colors.text, fontSize: 22, lineHeight: 28, fontWeight: '600' },
    content: { gap: 12, paddingTop: 8 },
    body: { color: colors.textSecondary, fontSize: 16, lineHeight: 24 },
    section: { color: colors.text, fontSize: 18, lineHeight: 24, fontWeight: '600', marginBottom: 6 },
    button: {
      minHeight: 48,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: colors.goldBorder,
      backgroundColor: colors.buttonBackground,
      borderRadius: 22,
      paddingHorizontal: 16,
    },
    disabled: { opacity: 0.5 },
    buttonText: { color: colors.buttonText, fontSize: 16, lineHeight: 22, fontWeight: '500' },
    error: { color: colors.danger, fontSize: 16, lineHeight: 24 },
    panel: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.outline,
      borderRadius: 16,
      padding: 16,
      gap: 8,
    },
  });
}
