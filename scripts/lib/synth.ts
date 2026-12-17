/**
 * A tiny, deterministic sound synthesiser for the self-made audio (A1, A2, A5). Everything is
 * made from oscillators and seeded noise, so the same command always makes the same file and the
 * result can be released as CC0. ffmpeg only encodes the finished samples to MP3.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Every self-made sound is mono at this rate: plenty for rumbles, wind and thuds. */
export const SAMPLE_RATE = 22050;

export type Signal = Float32Array;

export const samples = (seconds: number) => Math.round(seconds * SAMPLE_RATE);

/** A small, fast seeded random number generator (mulberry32), returning 0 ≤ n < 1. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed from a word, so each Creature or soundscape sounds different but repeatable. */
export function seedOf(text: string): number {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

export function silence(seconds: number): Signal {
  return new Float32Array(samples(seconds));
}

export function whiteNoise(seconds: number, random: () => number): Signal {
  const out = silence(seconds);
  for (let i = 0; i < out.length; i++) out[i] = random() * 2 - 1;
  return out;
}

/** Brown (red) noise: deep and rumbly. */
export function brownNoise(seconds: number, random: () => number): Signal {
  const out = silence(seconds);
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    last = (last + 0.02 * (random() * 2 - 1)) / 1.02;
    out[i] = last * 3.5;
  }
  return out;
}

/** A value that changes over time, given as [seconds, value] points joined by straight lines. */
export type Curve = number | [number, number][] | ((seconds: number) => number);

export function valueAt(curve: Curve, t: number): number {
  if (typeof curve === 'number') return curve;
  if (typeof curve === 'function') return curve(t);
  if (t <= curve[0]![0]) return curve[0]![1];
  for (let i = 1; i < curve.length; i++) {
    const [t1, v1] = curve[i]!;
    const [t0, v0] = curve[i - 1]!;
    if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0 || 1);
  }
  return curve[curve.length - 1]![1];
}

export type Wave = 'sine' | 'triangle' | 'saw' | 'square';

/** An oscillator whose frequency follows `frequency` (Hz). */
export function oscillator(seconds: number, frequency: Curve, wave: Wave = 'sine'): Signal {
  const out = silence(seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    phase = (phase + valueAt(frequency, i / SAMPLE_RATE) / SAMPLE_RATE) % 1;
    out[i] =
      wave === 'sine'
        ? Math.sin(2 * Math.PI * phase)
        : wave === 'triangle'
          ? 1 - 4 * Math.abs(phase - 0.5)
          : wave === 'saw'
            ? 2 * phase - 1
            : phase < 0.5
              ? 1
              : -1;
  }
  return out;
}

/** Multiplies a signal by an envelope curve (or another signal), in place. */
export function shape(signal: Signal, envelope: Curve | Signal): Signal {
  for (let i = 0; i < signal.length; i++) {
    const gain =
      envelope instanceof Float32Array ? (envelope[i] ?? 0) : valueAt(envelope, i / SAMPLE_RATE);
    signal[i]! *= gain;
  }
  return signal;
}

/** A slow wobble between 1 - depth and 1, for tremolo and swells. */
export function wobble(seconds: number, hz: number, depth: number, phase = 0): Signal {
  const out = silence(seconds);
  for (let i = 0; i < out.length; i++) {
    out[i] = 1 - depth * (0.5 + 0.5 * Math.sin(2 * Math.PI * (hz * (i / SAMPLE_RATE) + phase)));
  }
  return out;
}

/** One-pole low-pass filter; `passes` makes it steeper. Cutoff may change over time. */
export function lowpass(signal: Signal, cutoff: Curve, passes = 1): Signal {
  for (let pass = 0; pass < passes; pass++) {
    let last = 0;
    for (let i = 0; i < signal.length; i++) {
      const hz = valueAt(cutoff, i / SAMPLE_RATE);
      const k = 1 - Math.exp((-2 * Math.PI * hz) / SAMPLE_RATE);
      last += k * (signal[i]! - last);
      signal[i] = last;
    }
  }
  return signal;
}

export function highpass(signal: Signal, cutoff: number): Signal {
  const low = lowpass(Float32Array.from(signal), cutoff);
  for (let i = 0; i < signal.length; i++) signal[i]! -= low[i]!;
  return signal;
}

/** A resonant band-pass filter (RBJ biquad). The centre may change over time. */
export function bandpass(signal: Signal, centre: Curve, q: number): Signal {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < signal.length; i++) {
    const w = (2 * Math.PI * valueAt(centre, i / SAMPLE_RATE)) / SAMPLE_RATE;
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    const b0 = alpha / a0;
    const a1 = (-2 * Math.cos(w)) / a0;
    const a2 = (1 - alpha) / a0;
    const x = signal[i]!;
    const y = b0 * x - b0 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    signal[i] = y;
  }
  return signal;
}

/** Adds `source × gain` into `target`, starting `at` seconds in. Returns `target`. */
export function mixInto(target: Signal, source: Signal, gain = 1, at = 0): Signal {
  const offset = samples(at);
  for (let i = 0; i < source.length && offset + i < target.length; i++) {
    if (offset + i >= 0) target[offset + i]! += source[i]! * gain;
  }
  return target;
}

/** Scales a signal so its loudest sample is `peak`. */
export function normalise(signal: Signal, peak = 0.89): Signal {
  let max = 0;
  for (const value of signal) max = Math.max(max, Math.abs(value));
  if (max > 0) for (let i = 0; i < signal.length; i++) signal[i]! *= peak / max;
  return signal;
}

/** Short fades at both ends, so a one-shot sound never starts or stops with a click. */
export function declick(signal: Signal, seconds = 0.01): Signal {
  const n = Math.min(samples(seconds), Math.floor(signal.length / 2));
  for (let i = 0; i < n; i++) {
    signal[i]! *= i / n;
    signal[signal.length - 1 - i]! *= i / n;
  }
  return signal;
}

/**
 * Makes a seamless loop of `loopSeconds` from a longer signal: the extra audio after the loop is
 * crossfaded (equal power) into its start, so the end flows straight back into the beginning.
 */
export function crossfadeLoop(signal: Signal, loopSeconds: number): Signal {
  const loop = samples(loopSeconds);
  const fade = signal.length - loop;
  if (fade <= 0) throw new Error('crossfadeLoop needs extra audio after the loop to fade in');
  const out = signal.slice(0, loop);
  for (let i = 0; i < fade && i < loop; i++) {
    const t = i / fade;
    out[i] =
      signal[i]! * Math.sin((t * Math.PI) / 2) + signal[loop + i]! * Math.cos((t * Math.PI) / 2);
  }
  return out;
}

/**
 * Wraps a seamless loop with `marginSeconds` of itself on each side: the end of the loop before
 * it and the start after it. Players loop from `margin` to `margin + loop`, which lands inside
 * repeating audio even if an MP3 decoder adds or trims a few milliseconds of padding.
 */
export function padLoop(loop: Signal, marginSeconds: number): Signal {
  const margin = samples(marginSeconds);
  const out = new Float32Array(loop.length + margin * 2);
  out.set(loop.subarray(loop.length - margin), 0);
  out.set(loop, margin);
  out.set(loop.subarray(0, margin), margin + loop.length);
  return out;
}

/** 16-bit mono PCM WAV bytes. */
export function wavBytes(signal: Signal): Buffer {
  const data = Buffer.alloc(signal.length * 2);
  signal.forEach((value, i) => {
    data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), i * 2);
  });
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SAMPLE_RATE, 24);
  header.writeUInt32LE(SAMPLE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

/** Encodes a signal as a small mono MP3 with ffmpeg (libmp3lame). */
export function writeMp3(signal: Signal, output: string, bitrateKbps: number) {
  const wav = join(mkdtempSync(join(tmpdir(), 'dinoverse-synth-')), 'sound.wav');
  writeFileSync(wav, wavBytes(signal));
  execFileSync('ffmpeg', [
    '-y',
    '-loglevel',
    'error',
    '-i',
    wav,
    '-ac',
    '1',
    '-ar',
    String(SAMPLE_RATE),
    '-codec:a',
    'libmp3lame',
    '-b:a',
    `${bitrateKbps}k`,
    // No ID3 tags: they only add bytes.
    '-map_metadata',
    '-1',
    '-id3v2_version',
    '0',
    output,
  ]);
}
