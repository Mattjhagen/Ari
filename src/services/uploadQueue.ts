import * as FileSystem from 'expo-file-system/legacy';
import NetInfo from '@react-native-community/netinfo';
import { listRetryableRecordingSessions, listRecordingSessions, updateRecordingSession, deleteRecordingSession, type RecordingSession } from '@/persistence/database';
import { AriApiError, calculateFileSha256, deleteRemoteRecording, getRemoteRecording, hasBackendCredentials, retryRemoteRecording, uploadRecording } from '@/services/ariApi';
import { cleanupSensitiveTemporaryFiles, decryptRecordingToCache, deleteQueuedAudio, encryptedRecordingUri, storeEncryptedRecording } from '@/services/secureAudioQueue';
import { audioSessionController } from '@/audio/sessionController';
import { KeyedOperationLock } from '@/services/keyedOperationLock';
import { canDeleteLocalRecording } from '@/services/recordingPolicy';

const activeAccounts = new Set<string>();
const recordingLock = new KeyedOperationLock();
const retryDelayMs = (attempt: number) => Math.min(30 * 60_000, 15_000 * 2 ** Math.max(0, attempt - 1));

/** Recover the one interrupted native capture state without deleting unknown audio files. */
export async function recoverInterruptedRecordings(accountId: string) {
  await cleanupSensitiveTemporaryFiles();
  const sessions = await listRecordingSessions(accountId);
  for (const session of sessions.filter(item => ['recording', 'finalize_error'].includes(item.uploadState) || item.processingState === 'recording')) {
    if (audioSessionController.isActiveSession(session.id)) continue;
    try {
      const completedCiphertext = await encryptedRecordingUri(session.id);
      const localOnly = session.audioScope === 'field-consented' && !session.fieldUploadConsentAt;
      if (completedCiphertext) {
        await updateRecordingSession(session.id, accountId, { localUri: completedCiphertext, uploadState: localOnly ? 'local_only' : 'pending', processingState: localOnly ? 'saved_local' : 'interrupted', lastError: localOnly ? 'Ari recovered the encrypted field recording. It remains on this device and is not uploaded or analyzed.' : 'Ari recovered the encrypted recording after an interruption.' });
        continue;
      }
      if (session.localUri && !session.localUri.endsWith('.ari')) {
        const encrypted = await storeEncryptedRecording(session.localUri, accountId, session.id);
        await updateRecordingSession(session.id, accountId, { localUri: encrypted, uploadState: localOnly ? 'local_only' : 'pending', processingState: localOnly ? 'saved_local' : 'interrupted', lastError: localOnly ? 'Ari recovered and encrypted the field recording. It remains on this device and is not uploaded or analyzed.' : 'Ari recovered and encrypted the recording after an interruption.' });
        continue;
      }
      await updateRecordingSession(session.id, accountId, { uploadState: 'recording_recovery_error', processingState: 'interrupted', lastError: 'The interrupted audio file was not recoverable. Session details were retained; no upload was attempted.' });
    } catch {
      if (session.localUri && !session.localUri.endsWith('.ari')) await deleteQueuedAudio(session.localUri).catch(() => {});
      await updateRecordingSession(session.id, accountId, { localUri: undefined, uploadState: 'encryption_error', processingState: 'interrupted', lastError: 'Ari could not safely encrypt the interrupted audio. Any plaintext temporary file was removed; session details were retained and no upload was attempted.' }).catch(() => {});
    }
  }
}

export async function drainRecordingQueue(accountId: string, onChange?: () => void) {
  if (activeAccounts.has(accountId)) return;
  activeAccounts.add(accountId);
  try {
    if (!await hasBackendCredentials(accountId)) return;
    const network = await NetInfo.fetch();
    if (!network.isConnected || network.details?.isConnectionExpensive === true) return;
    const all = await listRecordingSessions(accountId);
    for (const session of all.filter(item => item.uploadState === 'acknowledged' && item.localUri && item.jobId)) {
      await recordingLock.run(`${accountId}:${session.id}`, async () => {
        try {
          const remote = await getRemoteRecording(accountId, session.jobId!);
          if (canDeleteLocalRecording(remote, session.uploadChecksum)) {
            await FileSystem.deleteAsync(session.localUri!, { idempotent: true });
            await updateRecordingSession(session.id, accountId, { localUri: undefined });
          }
        } catch { /* keep the verified source file until the server can confirm its checksum again */ }
      });
    }
    const pending = await listRetryableRecordingSessions(accountId);
    for (const session of pending) {
      await recordingLock.run(`${accountId}:${session.id}`, async () => {
        let attempts = session.attempts;
        let temporaryUri: string | undefined;
        try {
          const decrypted = await decryptRecordingToCache(session.localUri!, accountId, session.id);
          temporaryUri = decrypted.temporary ? decrypted.uri : undefined;
          const checksum = session.uploadChecksum ?? await calculateFileSha256(decrypted.uri);
          attempts += 1;
          await updateRecordingSession(session.id, accountId, { uploadState: 'uploading', attempts, uploadChecksum: checksum, nextRetryAt: undefined, lastError: undefined });
          const receipt = await uploadRecording({ ...session, localUri: decrypted.uri }, checksum);
          if (receipt.checksum !== checksum) throw new Error('The backend receipt checksum did not match the local recording.');
          const fieldStored = session.audioScope === 'field-consented';
          await updateRecordingSession(session.id, accountId, { uploadState: 'acknowledged', processingState: fieldStored ? 'stored_unprocessed' : receipt.state, jobId: receipt.id, uploadChecksum: checksum, lastError: undefined });
          // Keep the encrypted local original until a later status refresh confirms
          // completion and the same uploaded checksum.
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : 'Upload failed.';
          if (cause instanceof AriApiError && cause.status === 403) {
            await updateRecordingSession(session.id, accountId, { uploadState: 'authorization_blocked', attempts, nextRetryAt: undefined, lastError: message });
          } else if (cause instanceof AriApiError && cause.status === 401) {
            await updateRecordingSession(session.id, accountId, { uploadState: 'authentication_required', attempts, nextRetryAt: undefined, lastError: message });
          } else if (cause instanceof AriApiError && cause.status >= 400 && cause.status < 500 && cause.status !== 408 && cause.status !== 429) {
            await updateRecordingSession(session.id, accountId, { uploadState: 'upload_rejected', attempts, nextRetryAt: undefined, lastError: message });
          } else {
            const providerDelay = cause instanceof AriApiError ? cause.retryAfterMs : undefined;
            const nextRetryAt = new Date(Date.now() + (providerDelay ?? retryDelayMs(Math.max(1, attempts)))).toISOString();
            await updateRecordingSession(session.id, accountId, { uploadState: 'upload_retryable', attempts, nextRetryAt, lastError: message });
          }
        } finally { if (temporaryUri) await deleteQueuedAudio(temporaryUri); }
      });
      onChange?.();
    }
  } finally { activeAccounts.delete(accountId); }
}

function mergeJob(current: RecordingSession, remote: Awaited<ReturnType<typeof getRemoteRecording>>): Partial<RecordingSession> {
  const state = remote.state;
  return {
    jobId: remote.id,
    uploadState: remote.upload.state === 'verified' ? 'acknowledged' : current.uploadState,
    processingState: state,
    transcript: remote.transcript,
    transcriptSegments: remote.transcriptSegments,
    coaching: remote.coaching,
    title: remote.title,
    outcome: remote.outcome,
    trainingRelevance: remote.trainingRelevance,
    categories: remote.categories,
    language: remote.language,
    transcriptionProvenance: remote.transcriptionProvenance,
    analysisProvenance: remote.analysisProvenance,
    debriefUri: remote.debrief ? 'available' : undefined,
    lastError: remote.error,
  };
}

export async function refreshRecordingStatuses(accountId: string, onChange?: () => void) {
  const sessions = await listRecordingSessions(accountId);
  const remoteSessions = sessions.filter(session => session.jobId && !['complete', 'expired', 'deleted'].includes(session.processingState));
  for (const session of remoteSessions) {
    try {
      const remote = await getRemoteRecording(accountId, session.jobId!);
      await updateRecordingSession(session.id, accountId, mergeJob(session, remote));
      onChange?.();
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not refresh status.';
      if (message.includes('session expired')) break;
    }
  }
}

export async function removeRecording(session: RecordingSession) {
  await recordingLock.run(`${session.accountId}:${session.id}`, async () => {
    if (session.jobId) await deleteRemoteRecording(session.accountId, session.jobId);
    if (session.localUri) await FileSystem.deleteAsync(session.localUri, { idempotent: true });
    await deleteRecordingSession(session.id, session.accountId);
  });
}

export async function retryProcessing(session: RecordingSession) {
  await recordingLock.run(`${session.accountId}:${session.id}`, async () => {
    if (!session.jobId) throw new Error('The recording has not reached the backend yet.');
    await retryRemoteRecording(session.accountId, session.jobId);
    await updateRecordingSession(session.id, session.accountId, { processingState: 'queued', lastError: undefined });
  });
}

/** User initiated retry after resolving a prior authentication/policy failure. */
export async function retryUpload(session: RecordingSession) {
  await recordingLock.run(`${session.accountId}:${session.id}`, async () => {
    await updateRecordingSession(session.id, session.accountId, { uploadState: 'pending', nextRetryAt: undefined, lastError: undefined });
  });
  await drainRecordingQueue(session.accountId);
}
