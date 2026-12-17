import { piperModel, PIPER_MODELS } from './piper-models';
import type { PiperModel } from './piper-models';
import { VOICE_CACHE } from './piper-messages';
import type { PiperRequest, PiperResponse } from './piper-messages';
import { voiceChoice } from '../voices';
import type { VoiceId } from '../voices';
import { audioOutput } from '../audio/engine';

/**
 * Read-aloud's neural voices (ADR 0007), the same six as the learn site: each
 * is a Piper model, run on the device in a worker (`piper-worker.ts`). The
 * words never leave the device; only the voice's model is downloaded, once.
 * This side keeps track of which voices the device has downloaded, asks the
 * worker for one sentence at a time and plays it through Dinoverse's shared
 * audio output, so it follows mute and volume (A4).
 */

/** One sentence of speech, as the worker made it. */
export interface Sound {
  samples: Float32Array;
  sampleRate: number;
}

export type VoiceDownload =
  | { state: 'not-downloaded' }
  | { state: 'downloading'; share: number }
  | { state: 'downloaded' }
  | { state: 'failed' };

/** What the Read Aloud service needs from the neural voices, so tests can provide a fake. */
export interface NeuralVoices {
  /** How far the device has got with a voice. The same object until it changes, as React's external stores need. */
  status(voice: VoiceId): VoiceDownload;
  subscribe(listener: () => void): () => void;
  /** Resolves once the voice is on the device, downloading it if need be; rejects if it can't be had. */
  download(voice: VoiceId): Promise<void>;
  /** Makes one sentence of speech. */
  synthesize(voice: VoiceId, text: string, rate: number): Promise<Sound>;
  /** Plays a sentence, replacing any playing; `onEnded` is called when it finishes by itself. */
  play(sound: Sound, onEnded: () => void): void;
  /** Stops playing, and drops any sentences still being made. */
  stop(): void;
  /** Lets sound start: called straight from a tap or key press, as iPhones and iPads need. */
  unlock(): void;
}

/** The download size of a voice, in megabytes, for the settings. */
export const voiceMegabytes = (voice: VoiceId): number =>
  Math.round(piperModel(voiceChoice(voice).model).model.bytes / 1_000_000);

/** Whether this device can run a Piper voice at all. */
export function neuralVoicesOffered(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof Worker !== 'undefined' &&
    typeof WebAssembly !== 'undefined' &&
    typeof caches !== 'undefined' &&
    typeof AudioContext !== 'undefined' &&
    typeof crypto !== 'undefined' &&
    crypto.subtle !== undefined
  );
}

const NOT_DOWNLOADED: VoiceDownload = { state: 'not-downloaded' };
const DOWNLOADED: VoiceDownload = { state: 'downloaded' };
const FAILED: VoiceDownload = { state: 'failed' };

export function createNeuralVoices(): NeuralVoices {
  let worker: Worker | undefined;
  const downloads = new Map<string, VoiceDownload>();
  const waiting = new Map<string, { resolve: () => void; reject: (e: Error) => void }[]>();
  const listeners = new Set<() => void>();
  const sentences = new Map<number, { resolve: (s: Sound) => void; reject: (e: Error) => void }>();
  let nextId = 1;

  const modelOf = (voice: VoiceId) => piperModel(voiceChoice(voice).model);
  const byUrl = (url: string) =>
    PIPER_MODELS.find((m) => m.model.url === url) as PiperModel | undefined;

  const setDownload = (id: string, download: VoiceDownload) => {
    downloads.set(id, download);
    listeners.forEach((l) => l());
  };

  const settle = (id: string, error?: Error) => {
    for (const w of waiting.get(id) ?? []) {
      if (error) w.reject(error);
      else w.resolve();
    }
    waiting.delete(id);
  };

  const onResponse = (response: PiperResponse) => {
    if (response.kind === 'sound' || response.kind === 'failed') {
      const pending = sentences.get(response.id);
      sentences.delete(response.id);
      if (response.kind === 'sound')
        pending?.resolve({ samples: response.samples, sampleRate: response.sampleRate });
      else pending?.reject(new Error(response.reason));
      return;
    }
    const model = byUrl(response.url);
    if (!model) return;
    const id = model.id;
    if (response.kind === 'progress') {
      setDownload(id, {
        state: 'downloading',
        share: Math.min(1, response.received / model.model.bytes),
      });
    } else if (response.kind === 'downloaded') {
      setDownload(id, DOWNLOADED);
      settle(id);
    } else {
      setDownload(id, FAILED);
      settle(id, new Error(response.reason));
    }
  };

  const send = (request: PiperRequest) => {
    worker ??= (() => {
      const made = new Worker(new URL('./piper-worker.ts', import.meta.url), {
        type: 'module',
        name: 'piper',
      });
      made.onmessage = ({ data }: MessageEvent<PiperResponse>) => onResponse(data);
      made.onerror = () => {
        // The worker couldn't start (e.g. its script failed to load): fail everything waiting on it.
        for (const [, pending] of sentences) pending.reject(new Error('the voice worker stopped'));
        sentences.clear();
        for (const model of PIPER_MODELS) {
          if (waiting.has(model.id)) {
            setDownload(model.id, FAILED);
            settle(model.id, new Error('the voice worker stopped'));
          }
        }
        worker = undefined;
      };
      return made;
    })();
    worker.postMessage(request);
  };

  /**
   * Which voices the device already keeps, found once; and any file no voice
   * uses any more, such as one from before a voice's pin changed, let go.
   */
  let checked: Promise<void> | undefined;
  const check = () =>
    (checked ??= (async () => {
      try {
        const cache = await caches.open(VOICE_CACHE);
        const kept = new Set((await cache.keys()).map((r) => r.url));
        const used = new Set(PIPER_MODELS.flatMap((m) => [m.model.url, m.config.url]));
        await Promise.all(
          [...kept].filter((url) => !used.has(url)).map((url) => cache.delete(url)),
        );
        for (const m of PIPER_MODELS) {
          if (kept.has(m.model.url) && kept.has(m.config.url) && !downloads.has(m.id))
            setDownload(m.id, DOWNLOADED);
        }
      } catch {
        // Without the cache, every voice downloads again when it is used.
      }
    })());

  let playing: AudioBufferSourceNode | undefined;

  return {
    status(voice) {
      void check();
      return downloads.get(modelOf(voice).id) ?? NOT_DOWNLOADED;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    async download(voice) {
      await check();
      const model = modelOf(voice);
      const id = model.id;
      const state = downloads.get(id)?.state;
      if (state === 'downloaded') return;
      const done = new Promise<void>((resolve, reject) => {
        waiting.set(id, [...(waiting.get(id) ?? []), { resolve, reject }]);
      });
      if (state !== 'downloading') {
        setDownload(id, { state: 'downloading', share: 0 });
        send({ kind: 'download', model: model.model, config: model.config });
      }
      return done;
    },
    synthesize(voice, text, rate) {
      const choice = voiceChoice(voice);
      const model = piperModel(choice.model);
      const id = nextId++;
      return new Promise<Sound>((resolve, reject) => {
        sentences.set(id, { resolve, reject });
        send({
          kind: 'speak',
          id,
          model: model.model,
          config: model.config,
          speaker: choice.speaker,
          text,
          rate,
        });
      });
    },
    play(sound, onEnded) {
      const output = audioOutput();
      if (!output) {
        onEnded();
        return;
      }
      const ctx = output.context;
      if (playing) {
        playing.onended = null;
        playing.stop();
      }
      const buffer = ctx.createBuffer(1, sound.samples.length, sound.sampleRate);
      buffer.copyToChannel(Float32Array.from(sound.samples), 0);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(output.master);
      source.onended = () => {
        if (playing !== source) return;
        playing = undefined;
        onEnded();
      };
      playing = source;
      source.start();
    },
    stop() {
      if (playing) {
        playing.onended = null;
        try {
          playing.stop();
        } catch {
          // It had already finished.
        }
        playing = undefined;
      }
      if (sentences.size > 0) {
        send({ kind: 'stop', before: nextId });
        for (const [, pending] of sentences) pending.reject(new Error('stopped'));
        sentences.clear();
      }
    },
    unlock() {
      audioOutput();
    },
  };
}
