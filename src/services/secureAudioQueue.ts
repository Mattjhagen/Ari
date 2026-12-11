import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import * as SecureStore from 'expo-secure-store';
import { base64ToBytes, bytesToBase64, decryptAudioBytes, encryptAudioBytes } from '@/security/audioEncryption';

const keyFor = (accountId: string) => `ari.audio.key.${Array.from(accountId, c => c.codePointAt(0)?.toString(16)).join('-')}`;
const readBytes = async (uri: string) => base64ToBytes(await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 }));
const recordingsDirectory = `${FileSystem.documentDirectory}ari-recordings/`;
export const MAX_LOCAL_AUDIO_BYTES = 512 * 1024 * 1024;
export const RESERVED_RECORDING_BYTES = 32 * 1024 * 1024;

async function loadKey(accountId: string) {
  let encoded = await SecureStore.getItemAsync(keyFor(accountId));
  if (!encoded) {
    encoded = bytesToBase64(Crypto.getRandomBytes(32));
    await SecureStore.setItemAsync(keyFor(accountId), encoded, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
  }
  const key = base64ToBytes(encoded);
  if (key.length !== 32) throw new Error('The local audio encryption key is invalid.');
  return key;
}

export async function storeEncryptedRecording(sourceUri: string, accountId: string, recordingId: string) {
  const key = await loadKey(accountId);
  const plain = await readBytes(sourceUri);
  const nonce = Crypto.getRandomBytes(12);
  const encrypted = encryptAudioBytes(plain, key, nonce, accountId, recordingId);
  const verified = decryptAudioBytes(encrypted, key, accountId, recordingId);
  if (verified.length !== plain.length || verified.some((byte, index) => byte !== plain[index])) throw new Error('Encrypted audio integrity verification failed.');
  await FileSystem.makeDirectoryAsync(recordingsDirectory, { intermediates: true });
  const destination = `${recordingsDirectory}${recordingId}.ari`;
  const temporary = `${recordingsDirectory}.${recordingId}.${Array.from(Crypto.getRandomBytes(8), byte => byte.toString(16).padStart(2, '0')).join('')}.part`;
  try {
    await FileSystem.writeAsStringAsync(temporary, bytesToBase64(encrypted), { encoding: FileSystem.EncodingType.Base64 });
    const saved = await readBytes(temporary);
    const reopened = decryptAudioBytes(saved, key, accountId, recordingId);
    if (reopened.length !== plain.length || reopened.some((byte, index) => byte !== plain[index])) throw new Error('Encrypted recording verification failed.');
    const existing = await FileSystem.getInfoAsync(destination);
    if (existing.exists) throw new Error('An encrypted recording already exists for this session.');
    await FileSystem.moveAsync({ from: temporary, to: destination });
    await FileSystem.deleteAsync(sourceUri, { idempotent: true });
    return destination;
  } catch (error) {
    await FileSystem.deleteAsync(temporary, { idempotent: true }).catch(() => {});
    throw error;
  }
}

export async function decryptRecordingToCache(uri: string, accountId: string, recordingId: string, purpose: 'upload' | 'playback' | 'on-device' = 'upload') {
  if (!uri.endsWith('.ari')) return { uri, temporary: false };
  const key = await loadKey(accountId);
  const currentUri = await encryptedRecordingUri(recordingId);
  const encrypted = await readBytes(currentUri ?? uri);
  const plain = decryptAudioBytes(encrypted, key, accountId, recordingId);
  const name = purpose === 'upload' ? `ari-upload-${recordingId}` : `ari-${purpose}-${Crypto.randomUUID()}`;
  const destination = `${FileSystem.cacheDirectory}${name}.m4a`;
  await FileSystem.writeAsStringAsync(destination, bytesToBase64(plain), { encoding: FileSystem.EncodingType.Base64 });
  return { uri: destination, temporary: true };
}

export async function deleteQueuedAudio(uri?: string) {
  if (uri) await FileSystem.deleteAsync(uri, { idempotent: true });
}

export async function encryptedRecordingUri(recordingId: string) {
  const uri = `${recordingsDirectory}${recordingId}.ari`;
  return (await FileSystem.getInfoAsync(uri)).exists ? uri : undefined;
}

export async function assertLocalQueueCapacity(referencedUris: Array<string | undefined> = []) {
  const info = await FileSystem.getInfoAsync(recordingsDirectory);
  const included = new Set<string>();
  let used = 0;
  if (info.exists) {
    const names = await FileSystem.readDirectoryAsync(recordingsDirectory);
    for (const name of names) {
      if (!/^[A-Za-z0-9._-]+\.(?:ari|m4a|part)$/.test(name)) continue;
      const uri = `${recordingsDirectory}${name}`;
      const item = await FileSystem.getInfoAsync(uri);
      if (item.exists && !item.isDirectory) { used += item.size ?? 0; included.add(uri); }
    }
  }
  for (const uri of new Set(referencedUris.filter((value): value is string => Boolean(value)))) {
    if (included.has(uri)) continue;
    const item = await FileSystem.getInfoAsync(uri);
    if (item.exists && !item.isDirectory) used += item.size ?? 0;
  }
  if (used + RESERVED_RECORDING_BYTES > MAX_LOCAL_AUDIO_BYTES) throw new Error('Local recording storage is nearly full. Upload or delete saved recordings before recording again.');
}

/** Delete only derived plaintext playback/upload cache and incomplete encrypted temp writes. */
export async function cleanupSensitiveTemporaryFiles() {
  const cache = FileSystem.cacheDirectory;
  if (cache) {
    try {
      for (const name of await FileSystem.readDirectoryAsync(cache)) {
        if (/^ari-(?:upload|playback)-[A-Za-z0-9_-]{1,128}\.m4a$/.test(name)) await FileSystem.deleteAsync(`${cache}${name}`, { idempotent: true });
      }
    } catch { /* absent/unavailable cache is safe; normal play path will report failures */ }
  }
  try {
    for (const name of await FileSystem.readDirectoryAsync(recordingsDirectory)) {
      if (/^\.[A-Za-z0-9_-]{1,128}\.[a-f0-9]{16}\.part$/.test(name)) await FileSystem.deleteAsync(`${recordingsDirectory}${name}`, { idempotent: true });
    }
  } catch { /* directory has not been created yet */ }
}
