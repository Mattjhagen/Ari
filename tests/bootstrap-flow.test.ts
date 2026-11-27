const mockSecureSession = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockSecureSession.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => { mockSecureSession.set(key, value); }),
  deleteItemAsync: jest.fn(async (key: string) => { mockSecureSession.delete(key); }),
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
}));

jest.mock('@/persistence/database', () => ({ clearAccountData: jest.fn(async () => undefined) }));

import { LOCAL_DEMO_PROFILE, signInLocalDemo, signOutLocalDemo } from '@/bootstrap/localDemo';
import { readSession } from '@/security/session';

describe('local demo startup/auth regression', () => {
  beforeEach(() => mockSecureSession.clear());

  it('starts signed out, signs into the local demo, and signs out cleanly', async () => {
    expect(await readSession()).toBeNull();
    const profile = await signInLocalDemo();
    expect(profile).toEqual(LOCAL_DEMO_PROFILE);
    expect(await readSession()).toEqual(LOCAL_DEMO_PROFILE);
    await signOutLocalDemo(profile);
    expect(await readSession()).toBeNull();
  });
});
