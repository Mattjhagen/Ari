import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'expo-router';
import { setAudioModeAsync, useAudioPlayer } from 'expo-audio';
import { audioSessionController } from '@/audio/sessionController';
import { AudioPlaybackLifecycle } from '@/audio/playbackLifecycle';

const PlaybackContext = createContext<AudioPlaybackLifecycle | null>(null);

export function AudioPlaybackProvider({ children }: { children: ReactNode }) {
  const player = useAudioPlayer(null, { updateInterval: 100 });
  const lifecycleRef = useRef<AudioPlaybackLifecycle | null>(null);
  if (!lifecycleRef.current) lifecycleRef.current = new AudioPlaybackLifecycle({
    pause: () => player.pause(),
    replace: source => player.replace(source),
    play: () => player.play(),
    seekTo: seconds => player.seekTo(seconds, 0, 0),
    async prepare(source, isCurrent) {
      if (audioSessionController.getOwner()) throw new Error('Finish the active audio session before playing a recording.');
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true, shouldRouteThroughEarpiece: false });
      if (!isCurrent()) return;
      if (audioSessionController.getOwner()) throw new Error('Playback paused for an active audio session.');
      player.replace(source);
      const deadline = Date.now() + 12_000;
      while (isCurrent()) {
        if (audioSessionController.getOwner()) throw new Error('Playback paused for an active audio session.');
        if (player.isLoaded) return;
        if (player.currentStatus.playbackState === 'failed' || Date.now() >= deadline) throw new Error('The audio could not be loaded. Check the source or connection and try again.');
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    },
  });
  const lifecycle = lifecycleRef.current;
  const pathname = usePathname();

  useEffect(() => {
    lifecycle.activate();
    return () => lifecycle.dispose();
  }, [lifecycle]);
  useEffect(() => { lifecycle.pause(); }, [lifecycle, pathname]);
  useEffect(() => {
    const subscription = player.addListener('playbackStatusUpdate', status => lifecycle.observePosition(status.currentTime, status.didJustFinish));
    const unsubscribe = audioSessionController.subscribe(owner => { if (owner) lifecycle.pause(); });
    return () => { subscription.remove(); unsubscribe(); };
  }, [lifecycle, player]);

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
