import { useCallback, useEffect, useRef, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';
import type { BootstrapState, LocalProfile } from '@/domain/types';
import { loadLastKnownGoodConfig, migrateDatabase, saveProfile } from '@/persistence/database';
import { readSession } from '@/security/session';
import { signInLocalDemo, signOutLocalDemo } from '@/bootstrap/localDemo';

async function withTimeout<T>(promise: Promise<T>, label: string, timeoutMs = 8000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`${label} timed out. You can retry safely.`)), timeoutMs); });
  try { return await Promise.race([promise, timeout]); } finally { if (timer) clearTimeout(timer); }
}

export function useBootstrap() {
  const [state, setState] = useState<BootstrapState>('initializing');
  const [profile, setProfile] = useState<LocalProfile | null>(null);
  const [error, setError] = useState<string | null>(null);
  const bootingRef = useRef(false);

  const boot = useCallback(async () => {
    if (bootingRef.current) return;
    try {
      bootingRef.current = true; setError(null);
      setState('initializing');
      await new Promise((resolve) => setTimeout(resolve, 180));
      setState('migrating_database');
      await withTimeout(migrateDatabase(), 'Database migration');
      setState('restoring_session');
      const stored = await withTimeout(readSession(), 'Session restore');
      if (!stored) { setState('signed_out'); return; }
      await withTimeout(loadLastKnownGoodConfig(stored.accountId), 'Config restore');
      let isOnline = false;
      try {
        const network = await withTimeout(NetInfo.fetch(), 'Network check');
        isOnline = network.isConnected === true;
      } catch {
        isOnline = false;
      }
      setProfile(stored);
      setState(isOnline ? 'authenticated' : 'offline_limited');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to initialize local Field state.');
      setState('recoverable_error');
    } finally { bootingRef.current = false; }
  }, []);

  useEffect(() => { void boot(); }, [boot]);

  const signInDemo = useCallback(async () => {
    const next = await withTimeout(signInLocalDemo(), 'Local demo sign-in');
    await saveProfile(next); setProfile(next); setState('authenticated');
  }, []);
  const signOut = useCallback(async () => { if (profile) await signOutLocalDemo(profile); setProfile(null); setState('signed_out'); }, [profile]);

  return { state, profile, error, retry: boot, signInDemo, signOut };
}
