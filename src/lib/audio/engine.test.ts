import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  FakeAudioElement,
  installFakeAudioContext,
  installFakeAudioElement,
} from '../../test/fake-audio';
import { useSavedState } from '../storage/store';
import { STORAGE_KEY } from '../storage/state';
import { audioLevels, audioOutput, onAudioLevels, outputVolume, playClip } from './engine';

const settings = (
  changes: Parameters<ReturnType<typeof useSavedState.getState>['updateSettings']>[0],
) => useSavedState.getState().updateSettings(changes);

describe('the shared audio helper: mute and volume (A4)', () => {
  let audio: ReturnType<typeof installFakeAudioContext>;
  let clips: FakeAudioElement[];
  beforeEach(() => {
    useSavedState.getState().resetAll();
    audio = installFakeAudioContext();
    clips = installFakeAudioElement();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('starts unmuted at 80% volume', () => {
    expect(audioLevels()).toMatchObject({ muted: false, volume: 0.8 });
    expect(outputVolume()).toBe(0.8);
  });

  it('sets the master gain from the volume, and to silence when muted', () => {
    audioOutput();
    const master = audio.context()!.master;
    expect(master.gain.value).toBe(0.8);
    settings({ volume: 0.3 });
    expect(master.gain.value).toBe(0.3);
    settings({ muted: true });
    expect(master.gain.value).toBe(0);
    expect(outputVolume()).toBe(0);
    settings({ muted: false });
    expect(master.gain.value).toBe(0.3);
  });

  it('remembers mute and volume across visits (saved state)', () => {
    settings({ muted: true, volume: 0.45 });
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY)!);
    expect(saved.state.settings).toMatchObject({ muted: true, volume: 0.45 });
  });

  it('plays a clip at the global volume and follows volume changes', () => {
    const stop = playClip('/audio/creatures/rex-call.mp3');
    expect(stop).toBeTypeOf('function');
    expect(clips).toHaveLength(1);
    expect(clips[0]!.volume).toBe(0.8);
    settings({ volume: 0.5 });
    expect(clips[0]!.volume).toBe(0.5);
  });

  it('plays no clip at all while muted', () => {
    settings({ muted: true });
    expect(playClip('/audio/creatures/rex-call.mp3')).toBeNull();
    expect(clips).toHaveLength(0);
  });

  it('stops every playing clip the moment mute is switched on', async () => {
    const onEnd = vi.fn();
    playClip('/audio/names/rex.mp3', { onEnd });
    await Promise.resolve();
    await Promise.resolve();
    expect(clips[0]!.paused).toBe(false);
    settings({ muted: true });
    expect(clips[0]!.paused).toBe(true);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('calls onError, not onEnd, when a clip cannot play', () => {
    const onEnd = vi.fn();
    const onError = vi.fn();
    playClip('/missing.mp3', { onEnd, onError });
    clips[0]!.onerror?.();
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('tells listeners when mute or volume change, and not otherwise', () => {
    const listener = vi.fn();
    const unsubscribe = onAudioLevels(listener);
    settings({ name: 'Sam' });
    expect(listener).not.toHaveBeenCalled();
    settings({ muted: true });
    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ muted: true }),
      expect.objectContaining({ muted: false }),
    );
    unsubscribe();
    settings({ muted: false });
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
