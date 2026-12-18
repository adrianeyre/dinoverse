import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { creatures, credits } from '../../../data';
import { seededRandom } from '../../quiz/generate';
import {
  factHint,
  fewerOptions,
  footprintCreatures,
  footprintHint,
  pickOptions,
} from './footprints';

describe('footprint drawings', () => {
  const withPrints = footprintCreatures(creatures);

  it('at least 5 Creatures have a footprint with a Credit (G7)', () => {
    expect(withPrints.length).toBeGreaterThanOrEqual(5);
    for (const creature of withPrints) {
      const credit = credits.find((item) => item.id === creature.footprint.credit);
      expect(credit, creature.id).toBeDefined();
      expect(credit!.files).toContain(creature.footprint.file);
      expect(existsSync(resolve('public', creature.footprint.file)), creature.footprint.file).toBe(
        true,
      );
    }
  });

  it('describes each print without naming the Creature', () => {
    for (const creature of withPrints) {
      const alt = creature.footprint.alt.toLowerCase();
      for (const name of [creature.name, creature.nickname, creature.id]) {
        if (name) expect(alt, creature.id).not.toContain(name.toLowerCase());
      }
    }
  });

  it('gives every Creature its own drawing, so no two tracks look the same', () => {
    const files = withPrints.map((creature) => creature.footprint.file);
    expect(new Set(files).size).toBe(files.length);
  });
});

describe('options and hints', () => {
  const [a, b, c, d] = creatures;

  it('picks the answer and distinct others', () => {
    const options = pickOptions(a!, creatures, 4, seededRandom(3));
    expect(options).toHaveLength(4);
    expect(options).toContain(a);
    expect(new Set(options.map((option) => option.id)).size).toBe(4);
  });

  it('fewer options keeps the answer, the tried ones and one more', () => {
    const options = [a!, b!, c!, d!];
    const fewer = fewerOptions(options, c!.id, new Set([a!.id]));
    expect(fewer.map((option) => option.id)).toEqual([a!.id, b!.id, c!.id]);
  });

  it('words hints for the Level', () => {
    const stego = creatures.find((creature) => creature.id === 'stegosaurus')!;
    expect(factHint(stego, 'easy')).toBe('It ate plants. It was about 9 metres long.');
    expect(factHint(stego, 'expert')).toMatch(/herbivore \(a plant-eater\).*Late Jurassic/);
    const ptero = footprintCreatures(creatures).find((creature) => creature.id === 'pteranodon')!;
    expect(factHint(ptero, 'easy')).toContain('It could fly.');
    expect(footprintHint(ptero, 'easy')).toMatch(/^Look at the shape\. It is two small prints/);
  });
});
