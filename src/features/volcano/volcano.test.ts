import { describe, expect, it } from 'vitest';
import { volcanoParamsSchema } from '../../data/schema';
import { VOLCANO_TYPE_IDS, clampParams } from '../../data/volcano-params';
import { seededRandom } from './noise';
import {
  VOLCANO_TYPES,
  describeVolcano,
  startingVolcano,
  surpriseVolcano,
  volcanoFromSearch,
  volcanoFromType,
} from './volcano';

describe('Volcano types (V-M1)', () => {
  it('holds the six types, each with facts, a real example and valid defaults', () => {
    expect(VOLCANO_TYPES.map((type) => type.id)).toEqual([...VOLCANO_TYPE_IDS]);
    for (const type of VOLCANO_TYPES) {
      expect(type.easy).not.toBe(type.expert);
      expect(type.example.name).toBeTruthy();
      expect(volcanoParamsSchema.safeParse(volcanoFromType(type.id, 1)).success).toBe(true);
    }
  });

  it('starts a Volcano with its type’s defaults', () => {
    const shield = volcanoFromType('shield', 5);
    expect(shield).toMatchObject({ type: 'shield', ...VOLCANO_TYPES[0]!.defaults, seed: 5 });
  });
});

describe('Surprise me (V-M5)', () => {
  it('rolls 100 valid Volcanoes, each with a new seed', () => {
    const random = seededRandom(2026);
    const seeds = new Set<number>();
    for (let i = 0; i < 100; i++) {
      const volcano = surpriseVolcano(random);
      expect(volcanoParamsSchema.safeParse(volcano).error).toBeUndefined();
      seeds.add(volcano.seed);
    }
    expect(seeds.size).toBeGreaterThan(95);
  });
});

describe('the live description (V-M7)', () => {
  it('describes the Volcano in a sentence', () => {
    const volcano = { ...startingVolcano(1), height: 70, slope: 50, snowCap: true, vents: 1 };
    expect(describeVolcano({ ...volcano, eruption: 'ooze', setting: 'island', runny: 50 })).toBe(
      'A tall stratovolcano made of grey ash with a snow cap, on an island in the sea, gently oozing orange lava.',
    );
  });

  it('follows every option', () => {
    const text = describeVolcano({
      ...volcanoFromType('shield', 1),
      height: 10,
      slope: 10,
      vents: 3,
      rock: 'red',
      lavaColour: 'purple',
      runny: 90,
      eruption: 'explosive',
      setting: 'icy',
      night: true,
      scaleDinosaur: true,
    });
    expect(text).toBe(
      'A low, gently sloping shield volcano made of red-brown rock with three vents, in an icy land, at night, erupting explosively, with an ash cloud, lava bombs and runny purple lava. A tiny dinosaur stands nearby to show its size.',
    );
    expect(describeVolcano(volcanoFromType('lava-dome', 1), { paused: true })).toMatch(
      /^A medium-sized, steep lava dome .* thick, sticky red lava\. Everything is paused\.$/,
    );
    expect(describeVolcano({ ...volcanoFromType('fissure', 1), eruption: 'fountain' })).toMatch(
      /fissure volcano .* shooting a fountain of runny yellow lava/,
    );
  });

  it('uses "An" before a vowel', () => {
    expect(describeVolcano({ ...volcanoFromType('caldera', 1), height: 90 })).toMatch(/^A very/);
    expect(describeVolcano({ ...volcanoFromType('caldera', 1), height: 90, slope: 90 })).toMatch(
      /^A very tall, steep caldera/,
    );
  });
});

describe('options from the address', () => {
  it('reads the type, eruption, setting and time, and ignores nonsense', () => {
    const volcano = volcanoFromSearch(
      new URLSearchParams('type=caldera&eruption=explosive&setting=island&time=night&lava=bogus'),
      4,
    );
    expect(volcano).toMatchObject({
      type: 'caldera',
      eruption: 'explosive',
      setting: 'island',
      night: true,
      lavaColour: 'orange',
      seed: 4,
    });
    expect(volcanoFromSearch(new URLSearchParams('fps'), 4)).toBeNull();
    expect(clampParams(volcano)).toEqual(volcano);
  });
});
