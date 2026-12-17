/**
 * Read-aloud (ADR 0007). It speaks with one of six Piper neural voices, the same as the learn
 * site's, run on the device: the words never leave it. The first time a voice reads, its model is
 * downloaded once from Hugging Face (pinned and checked) and kept. Where a device cannot run
 * Piper, or the voice cannot be had, an on-device Web Speech voice reads instead (ADR 0004):
 * voices where `localService` is false send text to a server, so they are never used.
 */
import { useSyncExternalStore } from 'react';
import { audioLevels, onAudioLevels } from './audio/engine';
import { createNeuralVoices, neuralVoicesOffered, type NeuralVoices } from './piper/piper';
import { DEFAULT_VOICE, resolveVoice, voiceChoice, type VoiceId } from './voices';

export const speechSupported = () =>
  typeof window !== 'undefined' &&
  'speechSynthesis' in window &&
  'SpeechSynthesisUtterance' in window;

export function localVoices(): SpeechSynthesisVoice[] {
  if (!speechSupported()) return [];
  return window.speechSynthesis.getVoices().filter((voice) => voice.localService === true);
}

/** Read-aloud speeds offered to the child (F2). */
export const SPEECH_RATES = [
  { value: 0.7, label: 'Slow' },
  { value: 1, label: 'Normal' },
] as const;

/** The slow rate used to say a Creature's name when there is no recording (F3). */
export const NAME_RATE = 0.6;

export interface SpeakOptions {
  /** One of the six voices; the default is British male. */
  voice?: VoiceId | null;
  rate?: number;
  /** Identifies what is being read, so its button can show "Stop" (see useSpeaking). */
  key?: string;
}

let neural: NeuralVoices | null | undefined;
/** The Piper voices, where this device can run them; null otherwise. */
export function neuralVoices(): NeuralVoices | null {
  if (neural === undefined) neural = neuralVoicesOffered() ? createNeuralVoices() : null;
  return neural;
}

/** Swaps in fake Piper voices (or none, with null), for tests; undefined goes back to normal. */
export function setNeuralVoicesForTests(voices: NeuralVoices | null | undefined) {
  neural = voices;
}

/** Whether anything can read aloud on this device: a Piper voice, or an on-device voice. */
export const canSpeak = () => neuralVoices() !== null || localVoices().length > 0;

export type SpeechState =
  | { status: 'idle' }
  /** Getting the voice ready: downloading it the first time, then making the first sentence. */
  | { status: 'loading'; key: string; progress?: number }
  | { status: 'speaking'; key: string };

const IDLE: SpeechState = { status: 'idle' };
let state: SpeechState = IDLE;
const listeners = new Set<() => void>();
const setState = (next: SpeechState) => {
  state = next;
  listeners.forEach((listener) => listener());
};

/** Bumped on every new reading or stop, so anything left from an old reading is ignored. */
let generation = 0;

const SENTENCE_END = /[.!?…]+["'”’)\]]*(?=\s|$)/g;

/** Splits text into sentences, keeping their punctuation, so each can be made while one plays. */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  const push = (to: number) => {
    const sentence = text.slice(start, to).replace(/\s+/g, ' ').trim();
    if (sentence) out.push(sentence);
    start = to;
  };
  for (const match of text.matchAll(SENTENCE_END)) push(match.index + match[0].length);
  push(text.length);
  return out;
}

/** Reads with an on-device Web Speech voice. Returns false when the device has none. */
function speakWithDevice(sentences: string[], voiceId: VoiceId, rate: number, key: string) {
  const { voice, pitch } = resolveVoice(localVoices(), voiceId);
  if (!voice) return false;
  const mine = generation;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(sentences.join(' '));
  utterance.voice = voice;
  utterance.lang = voice.lang || voiceChoice(voiceId).accent;
  utterance.pitch = pitch;
  utterance.rate = rate;
  utterance.volume = audioLevels().volume;
  const done = () => {
    if (mine === generation) setState(IDLE);
  };
  utterance.onend = done;
  utterance.onerror = done;
  setState({ status: 'speaking', key });
  window.speechSynthesis.speak(utterance);
  return true;
}

/** Reads with the chosen Piper voice, making each next sentence while one plays. */
function speakWithNeural(
  voices: NeuralVoices,
  sentences: string[],
  voiceId: VoiceId,
  rate: number,
  key: string,
) {
  const mine = generation;
  const fallBack = () => {
    if (mine !== generation) return;
    if (!speakWithDevice(sentences, voiceId, rate, key)) setState(IDLE);
  };
  const make = (index: number) => {
    const sound = voices.synthesize(voiceId, sentences[index]!, rate);
    sound.catch(() => {}); // Handled where it is awaited, even if the reading stops first.
    return sound;
  };
  const playFrom = (index: number, made: ReturnType<typeof make>) => {
    made.then(
      (sound) => {
        if (mine !== generation) return;
        const next = index + 1 < sentences.length ? make(index + 1) : null;
        setState({ status: 'speaking', key });
        voices.play(sound, () => {
          if (mine !== generation) return;
          if (next) playFrom(index + 1, next);
          else setState(IDLE);
        });
      },
      () => {
        // A sentence could not be made: the device's own voice finishes the reading.
        if (mine === generation) fallBackFrom(index);
      },
    );
  };
  const fallBackFrom = (index: number) => {
    if (!speakWithDevice(sentences.slice(index), voiceId, rate, key)) setState(IDLE);
  };

  voices.unlock();
  const progress = () => {
    const download = voices.status(voiceId);
    return download.state === 'downloading' ? download.share : undefined;
  };
  setState({ status: 'loading', key, progress: progress() });
  const unsubscribe = voices.subscribe(() => {
    if (mine === generation && state.status === 'loading') {
      setState({ status: 'loading', key, progress: progress() });
    }
  });
  voices.download(voiceId).then(
    () => {
      unsubscribe();
      if (mine === generation) playFrom(0, make(0));
    },
    () => {
      unsubscribe();
      fallBack();
    },
  );
}

/**
 * Reads text aloud at the global volume. Returns false (and says nothing) when sound is muted
 * (A4) or the device has no way to speak.
 */
export function speak(text: string, { voice, rate = 1, key }: SpeakOptions = {}): boolean {
  if (audioLevels().muted) return false;
  const sentences = splitSentences(text);
  if (sentences.length === 0) return false;
  const voiceId = voice ?? DEFAULT_VOICE;
  const readingKey = key ?? text;
  stopSpeaking();
  const voices = neuralVoices();
  if (voices) {
    speakWithNeural(voices, sentences, voiceId, rate, readingKey);
    return true;
  }
  return speakWithDevice(sentences, voiceId, rate, readingKey);
}

/** Stops speech only if the text with this key is the one being read. */
export function stopSpeakingKey(key: string) {
  if (state.status !== 'idle' && state.key === key) stopSpeaking();
}

export function stopSpeaking() {
  generation += 1;
  if (speechSupported()) window.speechSynthesis.cancel();
  neural?.stop();
  if (state.status !== 'idle') setState(IDLE);
}

// Mute silences read-aloud too: stop whatever is being read the moment mute is switched on.
onAudioLevels((levels, previous) => {
  if (levels.muted && !previous.muted) stopSpeaking();
});

// Leaving the page always stops reading (some browsers otherwise keep going).
if (typeof window !== 'undefined') window.addEventListener('pagehide', () => stopSpeaking());

const subscribeSpeaking = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** What read-aloud is doing right now, for every Read-aloud button. */
export function useSpeechState(): SpeechState {
  return useSyncExternalStore(
    subscribeSpeaking,
    () => state,
    () => IDLE,
  );
}

/** True while the text with this key is being read aloud (or its voice is getting ready). */
export function useSpeaking(key: string): boolean {
  return useSyncExternalStore(
    subscribeSpeaking,
    () => state.status !== 'idle' && state.key === key,
    () => false,
  );
}

const subscribeVoices = (listener: () => void) => {
  if (!speechSupported()) return () => {};
  const synth = window.speechSynthesis;
  synth.addEventListener?.('voiceschanged', listener);
  return () => synth.removeEventListener?.('voiceschanged', listener);
};

let cachedVoices: SpeechSynthesisVoice[] = [];
const voicesSnapshot = () => {
  const next = localVoices();
  const same =
    next.length === cachedVoices.length && next.every((voice, i) => voice === cachedVoices[i]);
  if (!same) cachedVoices = next;
  return cachedVoices;
};

/** The on-device voices, updating when the browser finishes loading its voice list. */
export function useLocalVoices(): SpeechSynthesisVoice[] {
  return useSyncExternalStore(subscribeVoices, voicesSnapshot, () => cachedVoices);
}

/** Whether read-aloud can speak on this device, updating as the device's voices load. */
export function useCanSpeak(): boolean {
  const voices = useLocalVoices();
  return neuralVoices() !== null || voices.length > 0;
}
