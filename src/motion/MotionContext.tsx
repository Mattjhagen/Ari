import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import { Accelerometer } from 'expo-sensors';
import { useSharedValue, type SharedValue } from 'react-native-reanimated';
import { useAppearance } from '@/preferences/AppearanceContext';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { motionConfig } from '@/theme/motion';

type MotionContextValue = { x: SharedValue<number>; y: SharedValue<number>; available: boolean; active: boolean; reduced: boolean; preferenceReady: boolean };
const Context = createContext<MotionContextValue | null>(null);

export function MotionProvider({ children, enabled }: { children: ReactNode; enabled: boolean }) {
  const { preferences } = useAppearance();
  const { reduced, ready: systemPreferenceReady } = useReducedMotion(preferences.reducedMotion);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const [available, setAvailable] = useState(true);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const subscriptionRef = useRef<{ remove: () => void } | null>(null);
  const startRef = useRef(0);
  const sensorEnabled = enabled && Platform.OS !== 'web' && systemPreferenceReady && preferences.motionReactive && !reduced && active;

  useEffect(() => {
    const appSubscription = AppState.addEventListener('change', (next) => setActive(next === 'active'));
    return () => appSubscription.remove();
  }, []);

  useEffect(() => {
    const token = ++startRef.current;
    subscriptionRef.current?.remove(); subscriptionRef.current = null;
    if (!sensorEnabled) { x.value = 0; y.value = 0; return () => undefined; }
    let disposed = false;
    const start = async () => {
      try {
        const sensorAvailable = await Accelerometer.isAvailableAsync();
        if (disposed || token !== startRef.current) return;
        if (!sensorAvailable) { setAvailable(false); return; }
        setAvailable(true);
        Accelerometer.setUpdateInterval(motionConfig.sensorIntervalMs);
        const subscription = Accelerometer.addListener(({ x: rawX, y: rawY }) => {
          if (disposed || token !== startRef.current) return;
          x.value += (Math.max(-1, Math.min(1, rawX)) - x.value) * motionConfig.smoothing;
          y.value += (Math.max(-1, Math.min(1, rawY)) - y.value) * motionConfig.smoothing;
        });
        if (disposed || token !== startRef.current) subscription.remove(); else subscriptionRef.current = subscription;
      } catch {
        if (disposed || token !== startRef.current) return;
        setAvailable(false); x.value = 0; y.value = 0;
      }
    };
    void start();
    return () => { disposed = true; subscriptionRef.current?.remove(); subscriptionRef.current = null; };
  }, [sensorEnabled, x, y]);

  const value = useMemo(() => ({ x, y, available, active, reduced, preferenceReady: systemPreferenceReady }), [x, y, available, active, reduced, systemPreferenceReady]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useMotionController() {
  const value = useContext(Context);
  if (!value) throw new Error('useMotionController must be used within MotionProvider');
  return value;
}
