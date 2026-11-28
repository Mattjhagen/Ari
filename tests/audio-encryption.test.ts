import { base64ToBytes, bytesToBase64, decryptAudioBytes, encryptAudioBytes } from '../src/security/audioEncryption';

describe('queued audio encryption', () => {
  const key = Uint8Array.from({ length: 32 }, (_, index) => index);
  const nonce = Uint8Array.from({ length: 12 }, (_, index) => index + 32);
  const payload = new TextEncoder().encode('synthetic role-play recording bytes');

  it('round-trips encrypted payload and detects ciphertext changes', () => {
    const packed = encryptAudioBytes(payload, key, nonce, 'acct-a', 'recording-1');
    expect(bytesToBase64(base64ToBytes(bytesToBase64(packed)))).toBe(bytesToBase64(packed));
    expect(Array.from(decryptAudioBytes(packed, key, 'acct-a', 'recording-1'))).toEqual(Array.from(payload));
    const altered = packed.slice(); altered[altered.length - 1] ^= 1;
    expect(() => decryptAudioBytes(altered, key, 'acct-a', 'recording-1')).toThrow();
  });

  it('binds ciphertext to the account and recording identifier', () => {
    const packed = encryptAudioBytes(payload, key, nonce, 'acct-a', 'recording-1');
    expect(() => decryptAudioBytes(packed, key, 'acct-b', 'recording-1')).toThrow();
    expect(() => decryptAudioBytes(packed, key, 'acct-a', 'recording-2')).toThrow();
  });
});
