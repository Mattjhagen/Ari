import { canDeleteLocalRecording, isUploadEligible } from '@/services/recordingPolicy';

describe('field recording preservation and upload policy', () => {
  it('requires separate upload consent for field audio and excludes unverified legacy audio', () => {
    expect(isUploadEligible('field-consented')).toBe(false);
    expect(isUploadEligible('field-consented', 'not-a-timestamp')).toBe(false);
    expect(isUploadEligible('field-consented', new Date().toISOString())).toBe(true);
    expect(isUploadEligible('unverified')).toBe(false);
    expect(isUploadEligible('synthetic')).toBe(true);
  });

  it('retains local originals until the same verified upload reaches pipeline completion', () => {
    const checksum = 'a'.repeat(64);
    expect(canDeleteLocalRecording({ state: 'transcribing', upload: { state: 'verified', checksum } }, checksum)).toBe(false);
    expect(canDeleteLocalRecording({ state: 'complete', upload: { state: 'verified', checksum: 'b'.repeat(64) } }, checksum)).toBe(false);
    expect(canDeleteLocalRecording({ state: 'complete', upload: { state: 'pending', checksum } }, checksum)).toBe(false);
    expect(canDeleteLocalRecording({ state: 'complete', upload: { state: 'verified', checksum } }, checksum)).toBe(true);
  });
});
