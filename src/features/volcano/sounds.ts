/**
 * Volcano Maker's sounds (V-M9). While lava flows, a rumble and a bubbling loop play softly; each
 * explosive burst booms. Everything goes through the shared audio output, so it follows mute and
 * volume (A4). The loops stop on Pause, when the tab is hidden and when the page is left, and
 * nothing plays before the child has tapped or pressed a key. Captions describe what is playing
 * (PRD §11.3).
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { assetUrl } from '../../data';
import { audioOutput, isMuted } from '../../lib/audio/engine';
import { afterUserGesture, usePageVisible } from '../../lib/audio/gesture';
import { useSavedState } from '../../lib/storage/store';
import {
  VOLCANO_LOOP_MARGIN_SECONDS,
  VOLCANO_LOOP_SECONDS,
  VOLCANO_SOUNDS,
  type VolcanoSoundId,
} from './volcano-sound-files';

/** How loud each sound is next to the rest of the site: soft, never frightening. */
export const VOLCANO_GAINS: Record<VolcanoSoundId, number> = {
  rumble: 0.45,
  bubbling: 0.3,
  boom: 0.55,
};
const FADE_SECONDS = 0.6;
/** How long the "Boom!" caption stays. */
export const BOOM_CAPTION_MS = 1500;

const buffers = new Map<string, Promise<AudioBuffer>>();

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

/** Starts one sound. Loops fade in and play until the returned function fades them out. */
export function startVolcanoSound(id: VolcanoSoundId): () => void {
  const output = audioOutput();
  if (!output || isMuted()) return () => {};
  const { context, master } = output;
  const loop = id !== 'boom';
  let stopped = false;
  let playing: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

  loadBuffer(context, VOLCANO_SOUNDS[id].file)
    .then((buffer) => {
      if (stopped || isMuted()) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      const now = context.currentTime;
      if (loop) {
        source.loop = true;
        const end = VOLCANO_LOOP_MARGIN_SECONDS + VOLCANO_LOOP_SECONDS;
        source.loopStart = end <= buffer.duration ? VOLCANO_LOOP_MARGIN_SECONDS : 0;
        source.loopEnd = end <= buffer.duration ? end : buffer.duration;
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(VOLCANO_GAINS[id], now + FADE_SECONDS);
      } else {
        gain.gain.setValueAtTime(VOLCANO_GAINS[id], now);
      }
      source.connect(gain).connect(master);
      source.start(now, loop ? source.loopStart : 0);
      source.onended = () => {
        if (playing?.source === source) playing = null;
      };
      playing = { source, gain };
    })
    .catch(() => {
      // Silence is better than an error: Volcano Maker works the same without sound.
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
      gain.gain.linearRampToValueAtTime(0, now + 0.2);
      source.stop(now + 0.2);
    } catch {
      source.disconnect();
    }
  };
}

export interface VolcanoSoundState {
  /** Captions for what can be heard right now (empty when muted or nothing plays). */
  captions: string[];
  /** Play the boom for an explosive burst. */
  boom: () => void;
}

/**
 * Plays the lava loops while `flowing` (not paused) and returns captions. The boom is played by
 * calling `boom` on each burst.
 */
export function useVolcanoSounds(flowing: boolean): VolcanoSoundState {
  const muted = useSavedState((state) => state.settings.muted);
  const visible = usePageVisible();
  const active = flowing && !muted && visible;
  const [booming, setBooming] = useState(false);
  const boomTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const stopBoom = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!active) return;
    let stops: (() => void)[] = [];
    const cancel = afterUserGesture(() => {
      stops = [startVolcanoSound('rumble'), startVolcanoSound('bubbling')];
    });
    return () => {
      cancel();
      stops.forEach((stop) => stop());
    };
  }, [active]);

  // A boom still ringing stops on Pause and when the page is left.
  useEffect(() => {
    if (active) return;
    stopBoom.current?.();
    stopBoom.current = null;
  }, [active]);
  useEffect(
    () => () => {
      stopBoom.current?.();
      clearTimeout(boomTimer.current);
    },
    [],
  );

  const boom = useCallback(() => {
    if (!active) return;
    stopBoom.current?.();
    stopBoom.current = startVolcanoSound('boom');
    setBooming(true);
    clearTimeout(boomTimer.current);
    boomTimer.current = setTimeout(() => setBooming(false), BOOM_CAPTION_MS);
  }, [active]);

  const captions = active
    ? [
        `${VOLCANO_SOUNDS.rumble.caption} ${VOLCANO_SOUNDS.bubbling.caption}`,
        ...(booming ? [VOLCANO_SOUNDS.boom.caption] : []),
      ]
    : [];
  return { captions, boom };
}
