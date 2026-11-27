import type { LocalProfile } from '@/domain/types';
import { clearAccountData } from '@/persistence/database';
import { clearSession, writeSession } from '@/security/session';

export const LOCAL_DEMO_PROFILE: LocalProfile = {
  accountId: 'local-dev-account',
  displayName: 'Field Representative',
  role: 'representative',
};

export async function signInLocalDemo() {
  await writeSession(LOCAL_DEMO_PROFILE);
  return LOCAL_DEMO_PROFILE;
}

export async function signOutLocalDemo(profile: LocalProfile) {
  await clearAccountData(profile.accountId);
  await clearSession();
}
