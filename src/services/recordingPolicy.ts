import type { RecordingSession } from '@/persistence/database';

/** The development backend currently accepts synthetic test audio only. */
export function isUploadEligible(scope: RecordingSession['audioScope']) {
  return scope === 'synthetic';
}

/** Never discard the on-device original before verified processing completes. */
export function canDeleteLocalRecording(remote: { state: string; upload: { state: string; checksum?: string } }, expectedChecksum?: string) {
  return Boolean(expectedChecksum)
    && remote.upload.state === 'verified'
    && remote.upload.checksum === expectedChecksum
    && remote.state === 'complete';
}
