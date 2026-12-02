import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import type { ParticleIntensity } from '@/theme/motion';
import { resolveAppearance, themes, type AppearanceMode, type ThemeColors } from '@/theme/colors';
import { normalizeWorkspacePractice, type WorkspacePractice } from '@/workspace/practice';

export const todayCardKinds = ['calendar', 'manager', 'intel', 'payout'] as const;
export type TodayCardKind = typeof todayCardKinds[number];

export type AppearancePreferences = { themeMode: AppearanceMode; ambientParticles: boolean; motionReactive: boolean; reducedMotion: boolean; highContrastOutdoor: boolean; haptics: boolean; todayCards: TodayCardKind[]; dismissedTodayCards: TodayCardKind[]; particleIntensity: ParticleIntensity; workspacePractice: WorkspacePractice };
const defaults: AppearancePreferences = { themeMode: 'system', ambientParticles: true, motionReactive: true, reducedMotion: false, highContrastOutdoor: false, haptics: true, todayCards: [], dismissedTodayCards: [], particleIntensity: 'medium', workspacePractice: 'field-sales' };
const key = 'mmg.field.appearance.preferences';
type AppearanceContextValue = { preferences: AppearancePreferences; update: (patch: Partial<AppearancePreferences>) => Promise<boolean>; error: string | null; resolvedMode: 'light' | 'dark'; colors: ThemeColors };
const Context = createContext<AppearanceContextValue>({ preferences: defaults, update: async () => false, error: null, resolvedMode: 'dark', colors: themes.dark });

export function parseAppearancePreferences(raw: string | null): AppearancePreferences {
  if (!raw) return defaults;
  try {
    const value = JSON.parse(raw) as Omit<Partial<AppearancePreferences>, 'todayCards'> & { todayCards?: TodayCardKind[] | boolean };
    if (typeof value.ambientParticles !== 'boolean' || typeof value.motionReactive !== 'boolean' || typeof value.reducedMotion !== 'boolean' || typeof value.haptics !== 'boolean' || !['low', 'medium', 'high'].includes(value.particleIntensity ?? '')) return defaults;
    const themeMode = ['system', 'light', 'dark'].includes(value.themeMode ?? '') ? value.themeMode as AppearanceMode : defaults.themeMode;
    const enabled = value.todayCards;
    const dismissed = value.dismissedTodayCards;
    return {
      ...defaults,
      ...value,
      themeMode,
      highContrastOutdoor: typeof value.highContrastOutdoor === 'boolean' ? value.highContrastOutdoor : defaults.highContrastOutdoor,
      workspacePractice: normalizeWorkspacePractice((value as { workspacePractice?: unknown }).workspacePractice),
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
  const system = useColorScheme();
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
  const resolvedMode = resolveAppearance(preferences.themeMode, system);
  const value = useMemo(() => ({ preferences, update, error, resolvedMode, colors: themes[resolvedMode] }), [preferences, update, error, resolvedMode]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useAppearance() { return useContext(Context); }
export function useTheme() {
  const { colors, resolvedMode, preferences } = useContext(Context);
  const adjusted = useMemo(() => preferences.highContrastOutdoor ? {
    ...colors,
    background: resolvedMode === 'dark' ? '#000000' : '#FFFFFF',
    black: resolvedMode === 'dark' ? '#000000' : '#FFFFFF',
    surface: resolvedMode === 'dark' ? '#080808' : '#FFFFFF',
    panel: resolvedMode === 'dark' ? '#080808' : '#FFFFFF',
    surfaceRaised: resolvedMode === 'dark' ? '#161616' : '#F4F4F4',
    panelRaised: resolvedMode === 'dark' ? '#161616' : '#F4F4F4',
    text: resolvedMode === 'dark' ? '#FFFFFF' : '#000000',
    cream: resolvedMode === 'dark' ? '#FFFFFF' : '#000000',
    textSecondary: resolvedMode === 'dark' ? '#E3E3E3' : '#292929',
    muted: resolvedMode === 'dark' ? '#E3E3E3' : '#292929',
    outline: resolvedMode === 'dark' ? '#777777' : '#666666',
    line: resolvedMode === 'dark' ? '#777777' : '#666666',
    gold: resolvedMode === 'dark' ? '#FFE28A' : '#654800',
    goldStrong: resolvedMode === 'dark' ? '#FFE28A' : '#654800',
    goldBright: resolvedMode === 'dark' ? '#FFE28A' : '#654800',
  } : colors, [colors, preferences.highContrastOutdoor, resolvedMode]);
  return { colors: adjusted, mode: resolvedMode };
}
