import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { regions } from '../../data';
import { useSavedState } from '../../lib/storage/store';
import { FakeAudioContext, installFakeAudioContext } from '../../test/fake-audio';
import {
  AMBIENT_GAIN,
  afterUserGesture,
  ambientFor,
  loopPoints,
  startAmbient,
  useAmbientSound,
} from './ambient';
import {
  AMBIENT_IDS,
  AMBIENT_LOOP_SECONDS,
  AMBIENT_MARGIN_SECONDS,
  AMBIENT_SOUNDS,
} from './ambient-loops';

const settings = useSavedState.getState().updateSettings;
const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe('ambient soundscapes on the world map (A2)', () => {
  let audio: ReturnType<typeof installFakeAudioContext>;
  let fetches: string[];
  beforeEach(() => {
    useSavedState.getState().resetAll();
    audio = installFakeAudioContext();
    fetches = [];
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) => {
        fetches.push(url);
        return Promise.resolve({
          ok: true,
          arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
        });
      }),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const sources = () => audio.context()?.sources ?? [];

  it('gives every region a soundscape with a file and a description', () => {
    for (const region of regions) {
      const id = ambientFor(region.id);
      expect(id, region.id).toBeDefined();
      expect(AMBIENT_SOUNDS[id!].file).toMatch(/^audio\/ambient\/.+\.mp3$/);
      expect(AMBIENT_SOUNDS[id!].description).toBeTruthy();
    }
    expect(ambientFor(null)).toBeUndefined();
    expect(ambientFor('atlantis')).toBeUndefined();
    expect(new Set(regions.map((region) => ambientFor(region.id))).size).toBe(AMBIENT_IDS.length);
  });

  it('is off by default, so nothing loads or plays', async () => {
    const { result } = renderHook(() => useAmbientSound('europe'));
    await flush();
    expect(result.current).toBeNull();
    expect(fetches).toEqual([]);
    expect(audio.context()).toBeUndefined();
  });

  it('loops the region’s soundscape softly and without a gap when switched on', async () => {
    settings({ ambient: true });
    const { result } = renderHook(() => useAmbientSound('europe'));
    await flush();
    expect(result.current).toEqual({ id: 'coast', description: AMBIENT_SOUNDS.coast.description });
    expect(fetches).toEqual([expect.stringMatching(/audio\/ambient\/coast\.mp3$/)]);
    const [source] = sources();
    expect(source!.loop).toBe(true);
    expect(source!.loopStart).toBe(AMBIENT_MARGIN_SECONDS);
    expect(source!.loopEnd).toBe(AMBIENT_MARGIN_SECONDS + AMBIENT_LOOP_SECONDS);
    expect(source!.started).toEqual({ at: 0, offset: AMBIENT_MARGIN_SECONDS });
    // Through its own soft gain into the shared master volume.
    const context = audio.context()!;
    const gain = source!.connections[0] as (typeof context.gains)[number];
    expect(gain.connections).toEqual([context.master]);
    expect(gain.peak).toBe(AMBIENT_GAIN);
    expect(context.master.gain.value).toBe(0.8);
  });

  it('follows the global volume', async () => {
    settings({ ambient: true });
    renderHook(() => useAmbientSound('asia'));
    await flush();
    act(() => settings({ volume: 0.2 }));
    expect(audio.context()!.master.gain.value).toBe(0.2);
  });

  it('stops when the region changes, and starts the new region’s loop', async () => {
    settings({ ambient: true });
    const { rerender } = renderHook(({ id }) => useAmbientSound(id), {
      initialProps: { id: 'europe' as string | null },
    });
    await flush();
    rerender({ id: 'antarctica' });
    await flush();
    expect(sources()).toHaveLength(2);
    expect(sources()[0]!.stopped).not.toBeNull();
    expect(sources()[1]!.stopped).toBeNull();
    expect(fetches.at(-1)).toMatch(/wind\.mp3$/);
    rerender({ id: null });
    expect(sources()[1]!.stopped).not.toBeNull();
  });

  it('stops when the map is left', async () => {
    settings({ ambient: true });
    const { unmount } = renderHook(() => useAmbientSound('africa'));
    await flush();
    unmount();
    expect(sources()[0]!.stopped).not.toBeNull();
  });

  it('stops the moment Mute is switched on, and when ambience is switched off', async () => {
    settings({ ambient: true });
    const { result } = renderHook(() => useAmbientSound('africa'));
    await flush();
    act(() => settings({ muted: true }));
    expect(audio.context()!.master.gain.value).toBe(0);
    expect(sources()[0]!.stopped).not.toBeNull();
    expect(result.current).toBeNull();
    act(() => settings({ muted: false }));
    await flush();
    expect(sources()).toHaveLength(2);
    act(() => settings({ ambient: false }));
    expect(sources()[1]!.stopped).not.toBeNull();
  });

  it('plays nothing if stopped before the file has loaded', async () => {
    settings({ ambient: true });
    const stop = startAmbient('jungle');
    stop();
    await flush();
    expect(sources()).toHaveLength(0);
  });

  it('keeps the loop points inside a shorter file', () => {
    expect(loopPoints(12)).toEqual({ start: 1, end: 11 });
    expect(loopPoints(5)).toEqual({ start: 0, end: 5 });
  });

  it('waits for a first tap or key press before starting', () => {
    const userActivation = { hasBeenActive: false };
    vi.stubGlobal('navigator', { ...navigator, userActivation });
    const start = vi.fn();
    afterUserGesture(start);
    expect(start).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('pointerdown'));
    expect(start).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('keydown'));
    expect(start).toHaveBeenCalledTimes(1);

    const cancelled = vi.fn();
    const cancel = afterUserGesture(cancelled);
    cancel();
    window.dispatchEvent(new Event('keydown'));
    expect(cancelled).not.toHaveBeenCalled();

    userActivation.hasBeenActive = true;
    const now = vi.fn();
    afterUserGesture(now);
    expect(now).toHaveBeenCalledTimes(1);
  });

  it('does not make an AudioContext before the first gesture', async () => {
    vi.stubGlobal('navigator', { ...navigator, userActivation: { hasBeenActive: false } });
    settings({ ambient: true });
    renderHook(() => useAmbientSound('europe'));
    await flush();
    expect(FakeAudioContext.instances).toHaveLength(0);
    act(() => {
      window.dispatchEvent(new Event('pointerdown'));
    });
    await flush();
    await waitFor(() => expect(sources()).toHaveLength(1));
  });
});
