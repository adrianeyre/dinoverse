/**
 * Soft ambient soundscapes on the world map (A2, #96). The Home map calls `useAmbientSound`
 * with the region the child is exploring (or null for the whole map). When a grown-up has
 * switched "World map ambience" on in Settings and Mute is off, that region's loop plays
 * quietly at the global volume, and stops when the region changes or the map is left.
 *
 * Loops are local files (ADR 0004), decoded with Web Audio and looped with an
 * AudioBufferSourceNode between AMBIENT_MARGIN_SECONDS and margin + AMBIENT_LOOP_SECONDS, so
 * they play without a gap (see ./ambient-loops.ts). Nothing starts before the child has tapped
 * or pressed a key on the page.
 */
import { useEffect } from 'react';
import { assetUrl } from '../../data';
import { audioLevels, audioOutput } from '../../lib/audio/engine';
import { afterUserGesture, usePageVisible } from '../../lib/audio/gesture';
import { useSavedState } from '../../lib/storage/store';
import {
  AMBIENT_LOOP_SECONDS,
  AMBIENT_MARGIN_SECONDS,
  AMBIENT_SOUNDS,
  type AmbientId,
} from './ambient-loops';
import { REGION_ART } from './world-art';

/** How loud ambience is compared with other sounds: soft, so it never gets in the way. */
export const AMBIENT_GAIN = 0.35;
export const FADE_IN_SECONDS = 1.5;
export const FADE_OUT_SECONDS = 0.6;

/** The ambient loop for a region id, if it has one. */
export function ambientFor(regionId: string | null): AmbientId | undefined {
  return regionId ? REGION_ART[regionId]?.ambient : undefined;
}

const buffers = new Map<string, Promise<AudioBuffer>>();

/** Fetches (once) and decodes a local loop, by its path under public/. */
function loadBuffer(context: AudioContext, file: string): Promise<AudioBuffer> {
  let buffer = buffers.get(file);
  if (!buffer) {
    buffer = fetch(assetUrl(file))
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load ${file}`);
        return response.arrayBuffer();
      })
      .then((data) => context.decodeAudioData(data));
    buffer.catch(() => buffers.delete(file));
    buffers.set(file, buffer);
  }
  return buffer;
}

/** The loop points inside a decoded buffer, kept inside it even if it is shorter than expected. */
export function loopPoints(duration: number): { start: number; end: number } {
  const end = AMBIENT_MARGIN_SECONDS + AMBIENT_LOOP_SECONDS;
  return end <= duration ? { start: AMBIENT_MARGIN_SECONDS, end } : { start: 0, end: duration };
}

/**
 * Starts one ambient loop, fading in. Returns a function that fades it out and stops it.
 * Plays nothing if sound is muted or ambience is off by the time the file has loaded.
 */
export function startAmbient(id: AmbientId): () => void {
  const output = audioOutput();
  if (!output) return () => {};
  const { context, master } = output;
  let stopped = false;
  let playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  loadBuffer(context, AMBIENT_SOUNDS[id].file)
    .then((buffer) => {
      const { muted, ambient } = audioLevels();
      if (stopped || muted || !ambient) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const { start, end } = loopPoints(buffer.duration);
      source.loopStart = start;
      source.loopEnd = end;
      const gain = context.createGain();
      const now = context.currentTime;
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(AMBIENT_GAIN, now + FADE_IN_SECONDS);
      source.connect(gain).connect(master);
      source.start(now, start);
      playing = { source, gain };
    })
    .catch(() => {
      // No ambience is better than an error: the map works the same without it.
    });

  return () => {
    stopped = true;
    if (!playing) return;
    const { source, gain } = playing;
    playing = null;
    const now = context.currentTime;
    try {
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + FADE_OUT_SECONDS);
      source.stop(now + FADE_OUT_SECONDS);
    } catch {
      source.disconnect();
    }
  };
}

export { afterUserGesture };

/**
 * Plays the region's ambient loop while it is being explored (A2). Off unless the ambience
 * setting is on and Mute is off; pauses while the page is hidden. Returns the loop that should
 * be playing, with its text description, or null.
 */
export function useAmbientSound(
  regionId: string | null,
): { id: AmbientId; description: string } | null {
  const enabled = useSavedState((state) => state.settings.ambient);
  const muted = useSavedState((state) => state.settings.muted);
  const visible = usePageVisible();
  const id = ambientFor(regionId);
  const active = Boolean(id && enabled && !muted && visible);

  useEffect(() => {
    if (!active || !id) return;
    let stop = () => {};
    const cancel = afterUserGesture(() => {
      stop = startAmbient(id);
    });
    return () => {
      cancel();
      stop();
    };
  }, [active, id]);

  return active && id ? { id, description: AMBIENT_SOUNDS[id].description } : null;
}
