import { AudioPlaybackLifecycle, type AudioPlayerPort } from '../src/audio/playbackLifecycle';
import { resolveAppearance } from '../src/theme/colors';

function mockPlayer() {
  let released = false;
  const calls: string[] = [];
  const assertAlive = () => { if (released) throw Object.assign(new Error('Cannot use released native shared object'), { code: 'ERR_USING_RELEASED_SHARED_OBJECT' }); };
  const player: AudioPlayerPort = {
    pause: () => { assertAlive(); calls.push('pause'); },
    replace: () => { assertAlive(); calls.push('replace'); },
    play: () => { assertAlive(); calls.push('play'); },
    seekTo: async seconds => { assertAlive(); calls.push(`seek:${seconds}`); },
  };
  return { player, calls, release: () => { released = true; } };
}

describe('single-owner audio player lifecycle', () => {
  it('never calls Expo Audio methods after owner teardown', async () => {
    const fake = mockPlayer();
    const owner = new AudioPlaybackLifecycle(fake.player);
    expect(await owner.playAfter('preview', async () => 'synthetic-preview.mp3')).toBe(true);
    owner.dispose();
    fake.release();
    expect(owner.pause()).toBe(false);
    expect(await owner.playAfter('preview', async () => 'late-result.mp3')).toBe(false);
    expect(fake.calls).toEqual(['replace', 'play']);
  });

  it('cancels pending async resolution when the owner is disposed', async () => {
    const fake = mockPlayer();
    const owner = new AudioPlaybackLifecycle(fake.player);
    let finish!: (uri: string) => void;
    const pending = owner.playAfter('preview', () => new Promise<string>(resolve => { finish = resolve; }));
    owner.dispose();
    finish('late-preview.mp3');
    expect(await pending).toBe(false);
    expect(fake.calls).toEqual([]);
  });

  it('serializes previews through one player and makes pause idempotent', async () => {
    const fake = mockPlayer();
    const owner = new AudioPlaybackLifecycle(fake.player);
    await owner.playAfter('first', async () => 'first.mp3');
    await owner.playAfter('second', async () => 'second.mp3');
    expect(owner.pause('second')).toBe(true);
    expect(owner.pause()).toBe(false);
    expect(fake.calls).toEqual(['replace', 'play', 'pause', 'replace', 'play', 'pause']);
  });

  it('does not let an unmounting row pause another row playback', async () => {
    const fake = mockPlayer();
    const owner = new AudioPlaybackLifecycle(fake.player);
    await owner.playAfter('recording-b', async () => 'second-recording.m4a');
    expect(owner.pause('recording-a')).toBe(false);
    expect(owner.getOwner()).toBe('recording-b');
    expect(fake.calls).toEqual(['replace', 'play']);
  });

  it('seeks and bounds original evidence playback under the same root owner', async () => {
    const fake = mockPlayer();
    const owner = new AudioPlaybackLifecycle(fake.player);
    expect(await owner.playRange('evidence:one', async () => 'original.m4a', 1200, 1900)).toBe(true);
    expect(fake.calls).toEqual(['replace', 'seek:1.2', 'play']);
    expect(owner.getOwner()).toBe('evidence:one');
    expect(owner.pause('evidence:one')).toBe(true);
    await expect(owner.playRange('evidence:bad', async () => 'original.m4a', 1900, 1200)).rejects.toThrow(/range is invalid/);
  });

  it('keeps the root player usable across repeated History section switches', async () => {
    const fake = mockPlayer();
    const owner = new AudioPlaybackLifecycle(fake.player);
    for (let index = 0; index < 20; index += 1) {
      await owner.playAfter(`history-recording-${index}`, async () => `recording-${index}.m4a`);
      expect(owner.pause()).toBe(true);
      expect(owner.isActive()).toBe(true);
    }
    expect(await owner.playAfter('history-voice-preview', async () => 'preview.mp3')).toBe(true);
    owner.dispose();
    fake.release();
    expect(owner.pause()).toBe(false);
    expect(fake.calls).toHaveLength(62);
  });

  it('keeps the root-owned player active while appearance tokens switch', async () => {
    const fake = mockPlayer();
    const owner = new AudioPlaybackLifecycle(fake.player);
    await owner.playAfter('recording', async () => 'recording.m4a');
    const originalCalls = [...fake.calls];
    const paletteModes = ['light', 'dark', 'system'].flatMap(choice => [resolveAppearance(choice as 'light' | 'dark' | 'system', 'light'), resolveAppearance(choice as 'light' | 'dark' | 'system', 'dark')]);
    expect(paletteModes).toEqual(['light', 'light', 'dark', 'dark', 'light', 'dark']);
    expect(owner.getOwner()).toBe('recording');
    expect(owner.isActive()).toBe(true);
    expect(fake.calls).toEqual(originalCalls);
  });
});

it('waits for the native source before seeking and stops evidence at the media timestamp', async () => {
  const fake = mockPlayer();
  let ready!: () => void;
  let loading!: () => void;
  const beganLoading = new Promise<void>(resolve => { loading = resolve; });
  const owner = new AudioPlaybackLifecycle({
    ...fake.player,
    prepare: async source => {
      fake.player.replace(source);
      loading();
      await new Promise<void>(resolve => { ready = resolve; });
    },
  });
  const playback = owner.playRange('original', async () => 'original.m4a', 1200, 1900);
  await beganLoading;
  expect(fake.calls).toEqual(['replace']);
  ready();
  expect(await playback).toBe(true);
  expect(fake.calls).toEqual(['replace', 'seek:1.2', 'play']);
  owner.observePosition(1.89, false);
  expect(owner.getOwner()).toBe('original');
  owner.observePosition(1.91, false);
  expect(owner.getOwner()).toBeNull();
  expect(fake.calls.at(-1)).toBe('pause');
});
