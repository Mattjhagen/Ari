import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'expo-router';
import { useAudioPlayer } from 'expo-audio';
import { AudioPlaybackLifecycle } from '@/audio/playbackLifecycle';

const PlaybackContext = createContext<AudioPlaybackLifecycle | null>(null);

export function AudioPlaybackProvider({ children }: { children: ReactNode }) {
  const player = useAudioPlayer(null);
  const lifecycleRef = useRef<AudioPlaybackLifecycle | null>(null);
  if (!lifecycleRef.current) lifecycleRef.current = new AudioPlaybackLifecycle(player);
  const lifecycle = lifecycleRef.current;
  const pathname = usePathname();

  useEffect(() => {
    lifecycle.activate();
    return () => lifecycle.dispose();
  }, [lifecycle]);
  useEffect(() => { lifecycle.pause(); }, [lifecycle, pathname]);

  return <PlaybackContext.Provider value={lifecycle}>{children}</PlaybackContext.Provider>;
}

export function useAudioPlayback() {
  const value = useContext(PlaybackContext);
  if (!value) throw new Error('useAudioPlayback must be used within AudioPlaybackProvider.');
  return value;
}

export function useAudioPlaybackOwner(owner: string) {
  const playback = useAudioPlayback();
  const [active, setActive] = useState(() => playback.getOwner() === owner);
  useEffect(() => {
    setActive(playback.getOwner() === owner);
    return playback.subscribe(current => setActive(current === owner));
  }, [owner, playback]);
  return active;
}
