import * as SecureStore from 'expo-secure-store';
import type { LocalProfile } from '@/domain/types';

const SESSION_KEY = 'mmg.field.session.account';

export async function readSession(): Promise<LocalProfile | null> {
  const value = await SecureStore.getItemAsync(SESSION_KEY);
  if (!value) return null;
  try {
    const parsed = JSON.parse(value) as Partial<LocalProfile>;
    if (typeof parsed.accountId !== 'string' || !parsed.accountId || typeof parsed.displayName !== 'string' || typeof parsed.role !== 'string') return null;
    return parsed as LocalProfile;
  } catch {
    return null;
  }
}

export async function writeSession(profile: LocalProfile) {
  await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(profile), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY });
}

export async function clearSession() {
  await SecureStore.deleteItemAsync(SESSION_KEY);
}
