import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'expo-router';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { AudioPlaybackLifecycle, type AudioPlayerPort } from '@/audio/playbackLifecycle';

const PlaybackContext = createContext<AudioPlaybackLifecycle | null>(null);

export function AudioPlaybackProvider({ children }: { children: ReactNode }) {
  const player = useAudioPlayer(null);
  const port = useRef<AudioPlayerPort | null>(null);
  if (!port.current) {
    const waitFor = (ready: () => boolean, label: string, timeoutMs: number) => new Promise<void>((resolve, reject) => {
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let subscription: ReturnType<typeof player.addListener> | undefined;
      const finish = (error?: Error) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        subscription?.remove();
        if (error) reject(error); else resolve();
      };
      try {
        subscription = player.addListener('playbackStatusUpdate', status => {
          if (ready()) finish();
          else if (status.playbackState === 'error') finish(new Error(`Audio ${label} failed. Check the saved recording and try again.`));
        });
        if (ready()) { finish(); return; }
        timer = setTimeout(() => finish(new Error(`Audio ${label} timed out. The original recording is preserved.`)), timeoutMs);
      } catch (error) {
        finish(error instanceof Error ? error : new Error(`Audio ${label} failed.`));
      }
    });
    port.current = {
      pause: () => player.pause(),
      replace: source => player.replace(source),
      play: () => player.play(),
      seekTo: seconds => player.seekTo(seconds),
      preparePlayback: () => setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false, shouldPlayInBackground: false, playsInSilentMode: true }),
      waitUntilLoaded: () => waitFor(() => player.isLoaded, 'loading', 10_000),
      waitUntilPlaying: () => waitFor(() => player.playing, 'playback', 3_000),
    };
  }
  const lifecycleRef = useRef<AudioPlaybackLifecycle | null>(null);
  if (!lifecycleRef.current) lifecycleRef.current = new AudioPlaybackLifecycle(port.current);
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
