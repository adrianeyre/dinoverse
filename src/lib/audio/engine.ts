/**
 * The one shared audio helper (A4, #93). Every sound in Dinoverse goes through here: synthesised
 * effects, recorded clips (name pronunciations, Creature calls) and ambient loops. It reads mute
 * and volume from saved state, so switching mute on silences everything at once, and read-aloud
 * listens to it too (see ../speech.ts). All audio is local or synthesised (ADR 0004).
 */
import { useSavedState } from '../storage/store';
import type { Settings } from '../storage/state';

export interface AudioLevels {
  /** Global mute: nothing at all is heard. */
  muted: boolean;
  /** Global volume from 0 to 1. */
  volume: number;
  /** The "Sound effects" setting: taps, chimes and reward sounds. */
  effects: boolean;
  /** The ambient soundscapes setting for the world map. */
  ambient: boolean;
}

const clamp01 = (value: number) => (Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0);

const levelsOf = ({ muted, volume, sound, ambient }: Settings): AudioLevels => ({
  muted,
  volume: clamp01(volume),
  effects: sound,
  ambient,
});

/** The current mute, volume and sound settings. */
export const audioLevels = (): AudioLevels => levelsOf(useSavedState.getState().settings);

export const isMuted = () => audioLevels().muted;

/** The loudness every sound should play at right now: 0 when muted, otherwise the volume. */
export const outputVolume = () => {
  const { muted, volume } = audioLevels();
  return muted ? 0 : volume;
};

// ---------------------------------------------------------------------------------------------
// Web Audio: one shared context, with a master gain that follows mute and volume.

interface Output {
  context: AudioContext;
  /** Connect every node here, never straight to `context.destination`. */
  master: GainNode;
}

let output: Output | null = null;

function contextConstructor(): typeof AudioContext | undefined {
  if (typeof window === 'undefined') return undefined;
  return (
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  );
}

/**
 * The shared AudioContext and master gain, made on first use. Returns null when Web Audio is
 * missing. Call it from a tap or click where possible, so the browser lets sound start.
 */
export function audioOutput(): Output | null {
  if (output) {
    resumeAudio();
    return output;
  }
  try {
    const Ctor = contextConstructor();
    if (!Ctor) return null;
    const context = new Ctor();
    const master = context.createGain();
    master.gain.value = outputVolume();
    master.connect(context.destination);
    output = { context, master };
    resumeAudio();
    return output;
  } catch {
    return null;
  }
}

/** Wakes a suspended AudioContext. Browsers allow this during (or after) a tap or key press. */
export function resumeAudio() {
  if (output?.context.state === 'suspended') output.context.resume().catch(() => {});
}

function applyMasterGain() {
  if (!output) return;
  const { context, master } = output;
  const target = outputVolume();
  try {
    master.gain.cancelScheduledValues(context.currentTime);
    // Muting is instant; a volume change glides a little so it never clicks.
    if (target === 0) master.gain.setValueAtTime(0, context.currentTime);
    else master.gain.setTargetAtTime(target, context.currentTime, 0.02);
  } catch {
    master.gain.value = target;
  }
}

// ---------------------------------------------------------------------------------------------
// Recorded clips (HTMLAudioElement): name pronunciations and Creature calls and footsteps.

interface Clip {
  audio: HTMLAudioElement;
  finish: (failed?: boolean) => void;
}

const clips = new Set<Clip>();

export interface ClipOptions {
  /** Called once when the clip ends or is stopped. */
  onEnd?: () => void;
  /** Called instead of onEnd when the file cannot be played. */
  onError?: () => void;
}

/**
 * Plays a local audio file at the global volume. Returns a function that stops it, or null
 * (and plays nothing) when sound is muted or audio is not available. Mute stops it at once.
 */
export function playClip(url: string, { onEnd, onError }: ClipOptions = {}): (() => void) | null {
  if (isMuted() || typeof Audio === 'undefined') return null;
  let audio: HTMLAudioElement;
  try {
    audio = new Audio(url);
  } catch {
    return null;
  }
  audio.volume = outputVolume();
  let done = false;
  const clip: Clip = {
    audio,
    finish: (failed = false) => {
      if (done) return;
      done = true;
      clips.delete(clip);
      if (failed && onError) onError();
      else onEnd?.();
    },
  };
  audio.onended = () => clip.finish();
  audio.onerror = () => clip.finish(true);
  clips.add(clip);
  Promise.resolve()
    .then(() => audio.play())
    .catch(() => clip.finish(true));
  return () => {
    audio.pause();
    clip.finish();
  };
}

/** Stops every recorded clip that is playing. */
export function stopAllClips() {
  for (const clip of [...clips]) {
    clip.audio.pause();
    clip.finish();
  }
}

// ---------------------------------------------------------------------------------------------
// Following saved state.

type LevelsListener = (levels: AudioLevels, previous: AudioLevels) => void;
const listeners = new Set<LevelsListener>();

/** Calls `listener` whenever mute, volume or a sound setting changes. Returns an unsubscribe. */
export function onAudioLevels(listener: LevelsListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const sameLevels = (a: AudioLevels, b: AudioLevels) =>
  a.muted === b.muted &&
  a.volume === b.volume &&
  a.effects === b.effects &&
  a.ambient === b.ambient;

useSavedState.subscribe((state, previousState) => {
  if (state.settings === previousState.settings) return;
  const levels = levelsOf(state.settings);
  const previous = levelsOf(previousState.settings);
  if (sameLevels(levels, previous)) return;
  applyMasterGain();
  if (levels.muted) stopAllClips();
  else for (const clip of clips) clip.audio.volume = levels.volume;
  listeners.forEach((listener) => listener(levels, previous));
});

/** For tests: forget the shared AudioContext so the next call makes a fresh one. */
export function resetAudioForTests() {
  stopAllClips();
  output = null;
}
