import type { RecordingSession } from '@/persistence/database';

/** Field uploads need separate, recorded consent before requesting a server grant. */
export function isUploadEligible(scope: RecordingSession['audioScope'], fieldUploadConsentAt?: string) {
  return scope === 'synthetic' || (scope === 'field-consented' && Boolean(fieldUploadConsentAt && Number.isFinite(Date.parse(fieldUploadConsentAt))));
}

/** Never discard the on-device original before verified processing completes. */
export function canDeleteLocalRecording(remote: { state: string; upload: { state: string; checksum?: string } }, expectedChecksum?: string) {
  return Boolean(expectedChecksum)
    && remote.upload.state === 'verified'
    && remote.upload.checksum === expectedChecksum
    && remote.state === 'complete';
}
