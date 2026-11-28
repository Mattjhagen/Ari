import { gcm } from '@noble/ciphers/aes.js';

const MAGIC = new Uint8Array([0x41, 0x52, 0x49, 0x31]);
const NONCE_BYTES = 12;

export function encryptAudioBytes(plain: Uint8Array, key: Uint8Array, nonce: Uint8Array, accountId: string, recordingId: string) {
  if (key.length !== 32 || nonce.length !== NONCE_BYTES) throw new Error('Invalid audio encryption key or nonce.');
  const aad = new TextEncoder().encode(`${accountId}:${recordingId}`);
  const ciphertext = gcm(key, nonce, aad).encrypt(plain);
  const packed = new Uint8Array(MAGIC.length + nonce.length + ciphertext.length);
  packed.set(MAGIC, 0); packed.set(nonce, MAGIC.length); packed.set(ciphertext, MAGIC.length + nonce.length);
  return packed;
}

export function decryptAudioBytes(packed: Uint8Array, key: Uint8Array, accountId: string, recordingId: string) {
  if (key.length !== 32 || packed.length < MAGIC.length + NONCE_BYTES + 16 || MAGIC.some((value, index) => packed[index] !== value)) throw new Error('Encrypted audio file header is invalid.');
  const nonce = packed.slice(MAGIC.length, MAGIC.length + NONCE_BYTES);
  const ciphertext = packed.slice(MAGIC.length + NONCE_BYTES);
  const aad = new TextEncoder().encode(`${accountId}:${recordingId}`);
  return gcm(key, nonce, aad).decrypt(ciphertext);
}

export function bytesToBase64(bytes: Uint8Array) {
  let binary = '';
  const chunk = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunk) binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  return globalThis.btoa(binary);
}

export function base64ToBytes(value: string) {
  const binary = globalThis.atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
