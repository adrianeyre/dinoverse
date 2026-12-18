/**
 * Recipes for the world map's ambient soundscapes (A2). Each is rendered a little longer than
 * the loop, crossfaded so its end flows into its start, then padded with itself on both sides
 * (see src/features/world/ambient-loops.ts for why).
 */
import {
  AMBIENT_LOOP_SECONDS,
  AMBIENT_MARGIN_SECONDS,
  type AmbientId,
} from '../../src/features/world/ambient-loops.ts';
import {
  bandpass,
  brownNoise,
  crossfadeLoop,
  highpass,
  lowpass,
  mixInto,
  normalise,
  oscillator,
  padLoop,
  seeded,
  seedOf,
  shape,
  silence,
  whiteNoise,
  wobble,
  type Signal,
} from './synth.ts';

/** Extra audio rendered after the loop, faded into its start. */
export const CROSSFADE_SECONDS = 2;
const LENGTH = AMBIENT_LOOP_SECONDS + CROSSFADE_SECONDS;

type Random = () => number;

/** Short sounds scattered at random times across the whole render. */
function scatter(
  out: Signal,
  count: number,
  random: Random,
  make: (random: Random) => Signal,
  gain: number,
) {
  for (let i = 0; i < count; i++) {
    const at = random() * (LENGTH - 0.5);
    mixInto(out, make(random), gain * (0.6 + random() * 0.4), at);
  }
}

/** A short insect chirp: a high tone that pulses quickly. */
const chirp = (random: Random) => {
  const length = 0.12 + random() * 0.15;
  const tone = oscillator(length, 3800 + random() * 1200);
  shape(tone, wobble(length, 35 + random() * 15, 0.9));
  return shape(tone, (t) => Math.sin((Math.PI * t) / length));
};

/** A frog's croak: three low, quick pulses. */
const croak = (random: Random) => {
  const pitch = 260 + random() * 120;
  const tone = lowpass(
    oscillator(
      0.36,
      [
        [0, pitch * 1.1],
        [0.36, pitch * 0.9],
      ],
      'saw',
    ),
    900,
    2,
  );
  return shape(
    tone,
    (t) => Math.max(0, Math.sin((Math.PI * (t % 0.12)) / 0.09)) * (t % 0.12 < 0.09 ? 1 : 0),
  );
};

/** A water bubble: a tiny rising blip. */
const bubble = (random: Random) => {
  const length = 0.03 + random() * 0.04;
  const from = 300 + random() * 500;
  const tone = oscillator(length, [
    [0, from],
    [length, from * 2.5],
  ]);
  return shape(tone, (t) => Math.sin((Math.PI * t) / length));
};

/** Gusts: a slow, uneven swell made from smoothed random noise. */
function gusts(random: Random, smoothHz: number, depth: number): Signal {
  const swell = lowpass(whiteNoise(LENGTH, random), smoothHz, 3);
  normalise(swell, 1);
  for (let i = 0; i < swell.length; i++) swell[i] = 1 - depth * (0.5 + 0.5 * swell[i]!);
  return swell;
}

const RECIPES: Record<AmbientId, (random: Random) => Signal> = {
  forest: (random) => {
    const out = silence(LENGTH);
    const wind = bandpass(whiteNoise(LENGTH, random), (t) => 550 + 150 * Math.sin(t * 0.7), 0.6);
    mixInto(out, normalise(shape(wind, gusts(random, 0.4, 0.7)), 1), 0.8);
    const leaves = highpass(whiteNoise(LENGTH, random), 3000);
    mixInto(out, normalise(shape(leaves, gusts(random, 0.6, 0.9)), 1), 0.12);
    scatter(out, 9, random, chirp, 0.18);
    return out;
  },
  jungle: (random) => {
    const out = silence(LENGTH);
    const hum = lowpass(brownNoise(LENGTH, random), 300, 2);
    mixInto(out, normalise(hum, 1), 0.45);
    const buzz = bandpass(whiteNoise(LENGTH, random), 5200, 5);
    shape(buzz, wobble(LENGTH, 42, 0.8));
    shape(buzz, gusts(random, 0.3, 0.6));
    mixInto(out, normalise(buzz, 1), 0.35);
    scatter(out, 7, random, croak, 0.35);
    scatter(out, 14, random, chirp, 0.15);
    return out;
  },
  coast: (random) => {
    const out = silence(LENGTH);
    // Waves every few seconds: the sound brightens and swells as each one breaks.
    const period = 4 + random();
    const swell = (t: number) => {
      const phase = (t / period) % 1;
      return phase < 0.35 ? phase / 0.35 : Math.exp(-(phase - 0.35) * 4);
    };
    const surf = lowpass(whiteNoise(LENGTH, random), (t) => 300 + 1600 * swell(t), 2);
    mixInto(
      out,
      normalise(
        shape(surf, (t) => 0.25 + 0.75 * swell(t)),
        1,
      ),
      0.9,
    );
    const fizz = highpass(whiteNoise(LENGTH, random), 2500);
    mixInto(
      out,
      normalise(
        shape(fizz, (t) => swell(t) ** 3),
        1,
      ),
      0.12,
    );
    return out;
  },
  river: (random) => {
    const out = silence(LENGTH);
    const flow = lowpass(brownNoise(LENGTH, random), 700, 2);
    mixInto(out, normalise(flow, 1), 0.6);
    const burble = bandpass(whiteNoise(LENGTH, random), 1100, 1.5);
    shape(burble, gusts(random, 6, 0.8));
    mixInto(out, normalise(burble, 1), 0.4);
    scatter(out, 40, random, bubble, 0.25);
    return out;
  },
  desert: (random) => {
    const out = silence(LENGTH);
    const wind = bandpass(whiteNoise(LENGTH, random), (t) => 380 + 120 * Math.sin(t * 0.9), 2);
    mixInto(out, normalise(shape(wind, gusts(random, 0.35, 0.8)), 1), 0.8);
    const sand = highpass(whiteNoise(LENGTH, random), 4000);
    mixInto(out, normalise(shape(sand, gusts(random, 0.5, 0.9)), 1), 0.1);
    return out;
  },
  wind: (random) => {
    const out = silence(LENGTH);
    const low = bandpass(whiteNoise(LENGTH, random), (t) => 380 + 90 * Math.sin(t * 0.8), 8);
    const high = bandpass(whiteNoise(LENGTH, random), (t) => 570 + 120 * Math.sin(t * 0.55 + 1), 8);
    mixInto(out, normalise(shape(low, gusts(random, 0.3, 0.7)), 1), 0.6);
    mixInto(out, normalise(shape(high, gusts(random, 0.4, 0.8)), 1), 0.4);
    mixInto(out, normalise(lowpass(brownNoise(LENGTH, random), 200, 2), 1), 0.35);
    return out;
  },
};

/** The finished, padded loop for one soundscape, ready to encode. */
export function renderAmbient(id: AmbientId): Signal {
  const random = seeded(seedOf(`ambient-${id}`));
  const raw = normalise(highpass(RECIPES[id](random), 30), 0.7);
  return padLoop(crossfadeLoop(raw, AMBIENT_LOOP_SECONDS), AMBIENT_MARGIN_SECONDS);
}
