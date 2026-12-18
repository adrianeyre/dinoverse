import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { creatures } from '../../data';
import creditList from '../../data/credits.json';
import { makeCreature } from '../../test/fixtures';
import {
  REFERENCES,
  carsSentence,
  compareSentence,
  frameDistance,
  getReference,
  layoutRow,
  referencesFor,
  lineupModel,
  modelScale,
  sortLineup,
  type SizeItem,
} from './references';

const rex = creatures.find((c) => c.id === 'tyrannosaurus-rex')!;

describe('size comparison (S1)', () => {
  it('offers a grown-up, A Child, bus, house and football goal', () => {
    expect(REFERENCES.map((r) => r.id)).toEqual(['human', 'child', 'bus', 'house', 'goal']);
  });

  it('gives every reference its own credited 3D model', () => {
    const credits = new Set(creditList.map((credit) => credit.id));
    for (const reference of REFERENCES) {
      expect(reference.model).toMatch(/^models\/reference\/[a-z-]+\.glb$/);
      expect(existsSync(`public/${reference.model}`)).toBe(true);
      expect(credits).toContain(reference.credit);
      expect(creditList.find((c) => c.id === reference.credit)!.files).toContain(reference.model);
    }
  });

  it.each(REFERENCES.map((r) => r.id))(
    'draws the Creature and the %s at true relative scale',
    (id) => {
      const reference = getReference(id)!;
      const items: SizeItem[] = [
        { kind: 'reference', id, label: reference.label, reference },
        {
          kind: 'creature',
          id: rex.id,
          label: 'T. rex',
          url: 'x.glb',
          lengthM: rex.size.lengthM,
          heightM: rex.size.heightM,
        },
      ];
      const { placed } = layoutRow(items);
      const [ref, creature] = placed;
      expect(creature!.width / ref!.width).toBeCloseTo(rex.size.lengthM / reference.lengthM, 6);
      expect(creature!.height / ref!.height).toBeCloseTo(rex.size.heightM / reference.heightM, 6);
      // Side by side, never overlapping.
      expect(creature!.x - creature!.width / 2).toBeGreaterThan(ref!.x + ref!.width / 2);
    },
  );

  it('scales a loaded model to exactly its recorded length', () => {
    expect(modelScale(24.6, rex.size.lengthM) * 24.6).toBeCloseTo(rex.size.lengthM);
    expect(modelScale(0, 5)).toBe(1);
  });

  it('frames wider rows from further away', () => {
    expect(frameDistance(40, 5, 40, 16 / 9)).toBeGreaterThan(frameDistance(10, 5, 40, 16 / 9));
    expect(frameDistance(10, 20, 40, 16 / 9)).toBeGreaterThan(frameDistance(10, 5, 40, 16 / 9));
  });

  it('states the comparison in a sentence', () => {
    expect(compareSentence(rex, getReference('child')!)).toBe('About 3 times as tall as a child');
    expect(compareSentence(rex, getReference('human')!)).toBe(
      'About 2 times as tall as a grown-up',
    );
    expect(compareSentence(rex, getReference('bus')!)).toBe(
      'About 1.5 times as long as a double-decker bus',
    );
    expect(compareSentence(rex, getReference('house')!)).toBe('A house is about 2.5 times as tall');
    expect(carsSentence(rex)).toBe('As long as 3 cars');
    expect(carsSentence({ size: { lengthM: 1, heightM: 1, weightKg: 1 } })).toBe(
      'Shorter than a car',
    );
  });
});

describe('size lineup (S2)', () => {
  const small = makeCreature({
    id: 'a',
    name: 'A',
    size: { lengthM: 2, heightM: 3, weightKg: 900 },
  });
  const big = makeCreature({ id: 'b', name: 'B', size: { lengthM: 20, heightM: 1, weightKg: 50 } });

  it('sorts by length, height or weight', () => {
    expect(sortLineup([big, small], 'length').map((c) => c.id)).toEqual(['a', 'b']);
    expect(sortLineup([small, big], 'height').map((c) => c.id)).toEqual(['b', 'a']);
    expect(sortLineup([small, big], 'weight').map((c) => c.id)).toEqual(['b', 'a']);
  });

  it('uses the lighter LOD model when one exists', () => {
    const noLod = makeCreature({
      id: 'd',
      name: 'D',
      models: { life: { file: 'models/d.glb', credit: 'x' } },
    });
    expect(lineupModel(noLod)).toBe('models/d.glb');
    const withLod = makeCreature({
      id: 'c',
      name: 'C',
      models: { life: { file: 'models/c.glb', lod: 'models/c-lod.glb', credit: 'x' } },
    });
    expect(lineupModel(withLod)).toBe('models/c-lod.glb');
  });
});

describe('adjustable "A Child" height (S3)', () => {
  it('defaults to a typical seven-year-old at 1.2 m', () => {
    expect(getReference('child')!.heightM).toBe(1.2);
    expect(referencesFor(120)).toEqual(REFERENCES);
  });

  it('uses the height a grown-up set, keeping the other references unchanged', () => {
    const references = referencesFor(90);
    const child = references.find((r) => r.id === 'child')!;
    expect(child.heightM).toBe(0.9);
    // The model scales evenly, so the child keeps the same shape.
    expect(child.lengthM / child.heightM).toBeCloseTo(
      getReference('child')!.lengthM / getReference('child')!.heightM,
      2,
    );
    expect(compareSentence(rex, child)).toBe('About 4 times as tall as a child');
    expect(references.filter((r) => r.id !== 'child')).toEqual(
      REFERENCES.filter((r) => r.id !== 'child'),
    );
  });
});
