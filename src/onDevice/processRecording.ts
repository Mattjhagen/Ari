import { Platform } from 'react-native';
import { updateRecordingSession, type RecordingSession } from '@/persistence/database';
import { decryptRecordingToCache, deleteQueuedAudio } from '@/services/secureAudioQueue';
import { KeyedOperationLock } from '@/services/keyedOperationLock';
import { analyzeSession, describeNativeFailure, isAvailable, transcribeFile } from './ariOnDevice';

const processingLock = new KeyedOperationLock();

export async function processRecordingOnDevice(session: Pick<RecordingSession, 'id' | 'accountId' | 'localUri'>): Promise<void> {
  if (Platform.OS !== 'ios') {
    throw new Error('On-device processing is available only on iOS 26+.');
  }
  if (!session.localUri) {
    throw new Error('This recording has no local audio file to transcribe.');
  }
  await processingLock.run(session.id, async () => {
    const availability = await isAvailable();
    if (!availability.speech.available) {
      await updateRecordingSession(session.id, session.accountId, {
        processingState: 'on_device_unavailable',
        lastError: availability.speech.detail,
      });
      return;
    }

    await updateRecordingSession(session.id, session.accountId, {
      processingState: 'on_device_transcribing',
      lastError: undefined,
    });

    let temporaryUri: string | undefined;
    try {
      const decrypted = await decryptRecordingToCache(session.localUri!, session.accountId, session.id, 'on-device');
      if (decrypted.temporary) temporaryUri = decrypted.uri;
      const locale = availability.speech.preferredLocale ?? 'en-US';
      const transcription = await transcribeFile(decrypted.uri, locale);
      await updateRecordingSession(session.id, session.accountId, {
        transcript: transcription.text,
        transcriptSegments: transcription.segments.map(segment => ({ ...segment, speaker: 'Unknown' })),
        language: transcription.locale,
        transcriptionProvenance: {
          provider: 'SpeechTranscriber',
          model: 'SpeechTranscriber',
          engine: 'SpeechTranscriber',
          onDevice: true,
          locale: transcription.locale,
        },
        processingState: availability.languageModel.available ? 'on_device_analyzing' : 'on_device_transcribed',
        lastError: availability.languageModel.available ? undefined : availability.languageModel.detail,
      });

      if (!availability.languageModel.available) return;

      const analysis = await analyzeSession(transcription.text);
      await updateRecordingSession(session.id, session.accountId, {
        outcome: analysis.outcome,
        coaching: {
          summary: analysis.summary,
          keyPoints: analysis.keyPoints,
          objections: analysis.objections,
          nextSteps: analysis.nextSteps,
          coaching: analysis.coaching,
        },
        analysisProvenance: {
          provider: 'SystemLanguageModel',
          model: 'SystemLanguageModel',
          engine: 'SystemLanguageModel',
          onDevice: true,
          chunkCount: analysis.chunkCount,
          contextSize: analysis.contextSize,
          droppedUngroundedQuotes: analysis.droppedUngroundedQuotes,
        },
        processingState: 'on_device_complete',
        lastError: analysis.droppedUngroundedQuotes
          ? `${analysis.droppedUngroundedQuotes} coaching quote${analysis.droppedUngroundedQuotes === 1 ? '' : 's'} were dropped because they were not in the transcript.`
          : undefined,
      });
    } catch (cause) {
      await updateRecordingSession(session.id, session.accountId, {
        processingState: 'on_device_retryable',
        lastError: describeNativeFailure(cause),
      });
    } finally {
      if (temporaryUri) await deleteQueuedAudio(temporaryUri).catch(() => {});
    }
  });
}
