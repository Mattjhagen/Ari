import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import type { ParticleIntensity } from '@/theme/motion';

export const todayCardKinds = ['calendar', 'manager', 'intel', 'payout'] as const;
export type TodayCardKind = typeof todayCardKinds[number];

export type AppearancePreferences = { ambientParticles: boolean; motionReactive: boolean; reducedMotion: boolean; haptics: boolean; todayCards: TodayCardKind[]; dismissedTodayCards: TodayCardKind[]; particleIntensity: ParticleIntensity };
const defaults: AppearancePreferences = { ambientParticles: true, motionReactive: true, reducedMotion: false, haptics: true, todayCards: [], dismissedTodayCards: [], particleIntensity: 'medium' };
const key = 'mmg.field.appearance.preferences';
const Context = createContext<{ preferences: AppearancePreferences; update: (patch: Partial<AppearancePreferences>) => Promise<boolean>; error: string | null }>({ preferences: defaults, update: async () => false, error: null });

export function parseAppearancePreferences(raw: string | null): AppearancePreferences {
  if (!raw) return defaults;
  try {
    const value = JSON.parse(raw) as Omit<Partial<AppearancePreferences>, 'todayCards'> & { todayCards?: TodayCardKind[] | boolean };
    if (typeof value.ambientParticles !== 'boolean' || typeof value.motionReactive !== 'boolean' || typeof value.reducedMotion !== 'boolean' || typeof value.haptics !== 'boolean' || !['low', 'medium', 'high'].includes(value.particleIntensity ?? '')) return defaults;
    const enabled = value.todayCards;
    const dismissed = value.dismissedTodayCards;
    return {
      ...defaults,
      ...value,
      todayCards: enabled === true ? ['calendar', 'manager', 'intel'] : todayCardKinds.filter((card) => Array.isArray(enabled) && enabled.includes(card)),
      dismissedTodayCards: todayCardKinds.filter((card) => Array.isArray(dismissed) && dismissed.includes(card)),
    } as AppearancePreferences;
  } catch { return defaults; }
}

let preferenceWriteQueue: Promise<void> = Promise.resolve();
function persistPreferences(value: AppearancePreferences) {
  const next = preferenceWriteQueue.then(() => SecureStore.setItemAsync(key, JSON.stringify(value)));
  preferenceWriteQueue = next.then(() => undefined, () => undefined);
  return next;
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(defaults);
  const preferencesRef = useRef(preferences);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { void SecureStore.getItemAsync(key).then((raw) => { const next = parseAppearancePreferences(raw); preferencesRef.current = next; setPreferences(next); }).catch(() => setError('Appearance preferences could not be loaded.')); }, []);
  const update = async (patch: Partial<AppearancePreferences>) => {
    const previous = preferencesRef.current;
    const next = { ...previous, ...patch };
    preferencesRef.current = next; setPreferences(next); setError(null);
    try { await persistPreferences(next); return true; } catch { if (preferencesRef.current === next) { preferencesRef.current = previous; setPreferences(previous); } setError('Appearance preferences could not be saved.'); return false; }
  };
  const value = useMemo(() => ({ preferences, update, error }), [preferences, error]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAppearance() { return useContext(Context); }
