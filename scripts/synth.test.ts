// @vitest-environment node
/** The self-made sound synthesiser (A1, A2): repeatable, seamless loops and safe levels. */
import { describe, expect, it } from 'vitest';
import {
  AMBIENT_IDS,
  AMBIENT_LOOP_SECONDS,
  AMBIENT_MARGIN_SECONDS,
} from '../src/features/world/ambient-loops.ts';
import { resolve } from 'node:path';
import { validateContent } from './lib/content.ts';
import { renderAmbient } from './lib/ambient-sounds.ts';
import { CREATURE_SOUNDS, renderCall, renderFootsteps } from './lib/creature-sounds.ts';
import {
  SAMPLE_RATE,
  crossfadeLoop,
  padLoop,
  samples,
  seeded,
  wavBytes,
  whiteNoise,
} from './lib/synth.ts';

const peak = (signal: Float32Array) =>
  signal.reduce((max, value) => Math.max(max, Math.abs(value)), 0);

describe('synth', () => {
  it('makes the same noise from the same seed', () => {
    expect(whiteNoise(0.1, seeded(1))).toEqual(whiteNoise(0.1, seeded(1)));
    expect(whiteNoise(0.1, seeded(1))).not.toEqual(whiteNoise(0.1, seeded(2)));
  });

  it('crossfades a loop so its end flows into its start', () => {
    const raw = whiteNoise(3, seeded(3));
    const loop = crossfadeLoop(raw, 2);
    expect(loop.length).toBe(samples(2));
    // The sample after the last one is the first: exactly where the raw audio carried on.
    expect(loop[0]).toBeCloseTo(raw[samples(2)]!, 5);
    expect(loop.at(-1)).toBe(raw[samples(2) - 1]);
  });

  it('pads a loop with itself, so any span of loop length inside repeats exactly', () => {
    const loop = whiteNoise(1, seeded(4));
    const padded = padLoop(loop, 0.25);
    const period = loop.length;
    for (const start of [0, 100, samples(0.25), samples(0.4)]) {
      expect(padded[start]).toBe(padded[start + period]);
    }
  });

  it('writes 16-bit mono WAV at the sample rate', () => {
    const wav = wavBytes(new Float32Array(10));
    expect(wav.toString('ascii', 0, 4)).toBe('RIFF');
    expect(wav.readUInt16LE(22)).toBe(1);
    expect(wav.readUInt32LE(24)).toBe(SAMPLE_RATE);
    expect(wav.length).toBe(44 + 20);
  });
});

describe('Creature sound recipes', () => {
  it('has a call and footsteps for every Creature', () => {
    const ids = validateContent(resolve('src/data')).content.creatures.map(
      ({ creature }) => creature.id,
    );
    expect(Object.keys(CREATURE_SOUNDS).sort()).toEqual(ids.sort());
  });

  it.each(Object.entries(CREATURE_SOUNDS))(
    '%s renders short, repeatable, unclipped sounds',
    (id, recipe) => {
      const call = renderCall(id, recipe.call);
      expect(call).toEqual(renderCall(id, recipe.call));
      expect(call.length).toBe(samples(recipe.call.seconds));
      expect(peak(call)).toBeLessThan(0.9);
      expect(peak(call)).toBeGreaterThan(0.5);
      const steps = renderFootsteps(id, recipe.footsteps);
      expect(steps.length).toBe(samples(recipe.footsteps.seconds));
      expect(peak(steps)).toBeLessThan(0.9);
      // Starts and ends silently, so it never clicks.
      expect(Math.abs(call[0]!)).toBe(0);
      expect(Math.abs(steps.at(-1)!)).toBe(0);
    },
  );

  it('sounds different for each Creature', () => {
    const rex = renderCall('tyrannosaurus-rex', CREATURE_SOUNDS['tyrannosaurus-rex']!.call);
    const raptor = renderCall('velociraptor', CREATURE_SOUNDS.velociraptor!.call);
    expect(rex).not.toEqual(raptor);
  });
});

describe('ambient soundscapes', () => {
  it.each(AMBIENT_IDS)('%s is a padded, seamless loop', (id) => {
    const loop = renderAmbient(id);
    const period = samples(AMBIENT_LOOP_SECONDS);
    expect(loop.length).toBe(period + 2 * samples(AMBIENT_MARGIN_SECONDS));
    // Around both loop points the audio repeats with the loop's period.
    for (const offset of [
      0,
      samples(AMBIENT_MARGIN_SECONDS) - 1,
      samples(AMBIENT_MARGIN_SECONDS) + 5,
    ]) {
      expect(loop[offset]).toBe(loop[offset + period]);
    }
    expect(peak(loop)).toBeLessThanOrEqual(0.71);
  });
});
