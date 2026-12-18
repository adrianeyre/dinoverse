/**
 * Recipes for Volcano Maker's self-made sounds (V-M9): a rumble and a bubbling loop, and a boom.
 * Synthesised from seeded noise and tones, so they are self-made and released as CC0. Kept soft:
 * a deep rumble and a round, distant boom rather than anything sharp or frightening.
 */
import {
  VOLCANO_LOOP_MARGIN_SECONDS,
  VOLCANO_LOOP_SECONDS,
  type VolcanoSoundId,
} from '../../src/features/volcano/volcano-sound-files.ts';
import {
  brownNoise,
  crossfadeLoop,
  declick,
  highpass,
  lowpass,
  mixInto,
  normalise,
  oscillator,
  padLoop,
  seeded,
  seedOf,
  shape,
  whiteNoise,
  wobble,
  type Signal,
} from './synth.ts';

const CROSSFADE_SECONDS = 1.5;
const LOOP_RENDER = VOLCANO_LOOP_SECONDS + CROSSFADE_SECONDS;

type Random = () => number;

function rumble(random: Random): Signal {
  const body = lowpass(brownNoise(LOOP_RENDER, random), 110, 2);
  shape(body, wobble(LOOP_RENDER, 0.25, 0.35, random()));
  const low = oscillator(LOOP_RENDER, (t) => 36 + Math.sin(t * 0.8) * 3);
  shape(low, wobble(LOOP_RENDER, 0.5, 0.5, random()));
  return mixInto(body, low, 0.35);
}

/** One gloopy bubble: a low tone that rises as it pops. */
function bubble(random: Random): Signal {
  const length = 0.06 + random() * 0.08;
  const from = 90 + random() * 120;
  const tone = oscillator(length, [
    [0, from],
    [length, from * 2.2],
  ]);
  return shape(tone, (t) => Math.sin((Math.PI * t) / length) ** 2);
}

function bubbling(random: Random): Signal {
  const bed = lowpass(brownNoise(LOOP_RENDER, random), 320, 2);
  shape(bed, wobble(LOOP_RENDER, 0.7, 0.4, random()));
  const pops = new Float32Array(bed.length);
  const count = Math.round(LOOP_RENDER * 7);
  for (let i = 0; i < count; i++) {
    mixInto(pops, bubble(random), 0.5 + random() * 0.5, random() * (LOOP_RENDER - 0.2));
  }
  lowpass(pops, 900, 2);
  return mixInto(bed, pops, 1.4);
}

function boom(random: Random): Signal {
  const seconds = 2.6;
  const crack = lowpass(
    whiteNoise(seconds, random),
    [
      [0, 900],
      [0.4, 220],
      [seconds, 60],
    ],
    3,
  );
  // A soft attack (no sharp click) and a long fade.
  shape(crack, (t) => Math.min(1, t / 0.05) * Math.exp(-t * 2.2));
  const thump = oscillator(seconds, [
    [0, 62],
    [seconds, 28],
  ]);
  shape(thump, (t) => Math.min(1, t / 0.04) * Math.exp(-t * 2.6));
  return declick(mixInto(crack, thump, 0.9), 0.02);
}

/** The finished sound, ready to encode: loops padded for gapless looping, the boom as it is. */
export function renderVolcanoSound(id: VolcanoSoundId): Signal {
  const random = seeded(seedOf(`volcano-${id}`));
  if (id === 'boom') return normalise(highpass(boom(random), 25), 0.75);
  const raw = normalise(highpass(id === 'rumble' ? rumble(random) : bubbling(random), 25), 0.7);
  return padLoop(crossfadeLoop(raw, VOLCANO_LOOP_SECONDS), VOLCANO_LOOP_MARGIN_SECONDS);
}
