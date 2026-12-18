import { describe, expect, it } from 'vitest';
import { makeCreature } from '../test/fixtures';
import { creatures as roster } from './index';
import {
  eraOf,
  habitatOf,
  honestyLabels,
  kindOf,
  neighboursOf,
  similarTo,
  sizeBandOf,
} from './derived';

const rex = makeCreature({
  id: 'rex',
  name: 'Rex',
  mya: { from: 68, to: 66 },
  regions: ['North America'],
  tags: ['popular', 'theropod'],
});
const trike = makeCreature({
  id: 'trike',
  name: 'Trike',
  diet: 'herbivore',
  mya: { from: 68, to: 66 },
  regions: ['North America'],
  tags: ['popular', 'ceratopsian'],
});
const raptor = makeCreature({
  id: 'raptor',
  name: 'Raptor',
  mya: { from: 75, to: 71 },
  regions: ['Asia'],
  tags: ['theropod'],
});
const ptero = makeCreature({
  id: 'ptero',
  name: 'Ptero',
  group: 'pterosaur',
  diet: 'piscivore',
  mya: { from: 86, to: 84 },
  regions: ['North America'],
  size: { lengthM: 1.8, heightM: 1.8, weightKg: 25 },
});
const all = [rex, trike, raptor, ptero];

describe('derived Creature facts', () => {
  it('labels non-dinosaurs accurately', () => {
    expect(kindOf(rex).short).toBe('Dinosaur');
    expect(kindOf(ptero).short).toBe('Pterosaur');
    expect(kindOf(ptero).long).toMatch(/not a dinosaur/);
    expect(kindOf({ group: 'marine reptile' }).long).toMatch(/not a dinosaur/);
  });

  it('works out habitat, size band and era from data', () => {
    expect(habitatOf(rex)).toBe('land');
    expect(habitatOf(ptero)).toBe('flying');
    expect(habitatOf({ group: 'marine reptile' })).toBe('swimming');
    expect(sizeBandOf(ptero)).toBe('small');
    expect(sizeBandOf(rex)).toBe('large');
    expect(sizeBandOf({ size: { lengthM: 25, heightM: 9, weightKg: 1 } })).toBe('giant');
    expect(eraOf(rex)).toBe('Cretaceous');
    expect(eraOf({ period: 'Late Jurassic' })).toBe('Jurassic');
  });

  it('finds neighbours whose time and region both overlap', () => {
    expect(neighboursOf(rex, all).map((c) => c.id)).toEqual(['trike']);
    // Same region but a different time.
    expect(neighboursOf(ptero, all)).toEqual([]);
  });

  it('finds similar Creatures by shared tags, ignoring generic tags like "popular"', () => {
    expect(similarTo(rex, all).map((c) => c.id)).toEqual(['raptor']);
    expect(similarTo(trike, all).map((c) => c.id)).toEqual([]);
  });

  it('shows Honesty labels from the confidence fields', () => {
    const labels = honestyLabels({ confidence: { colour: 'unknown', sound: 'speculative' } });
    expect(labels.map((l) => l.topic)).toEqual(['Colour', 'Sound', 'Speed']);
    expect(labels[1]!.tag).toBe('Scientists think…');
    expect(
      honestyLabels({ confidence: { colour: 'known', sound: 'known' } }).map((l) => l.topic),
    ).toEqual(['Speed']);
  });
});

describe('posture Honesty label', () => {
  it('appears only when posture is uncertain', () => {
    const topics = (posture?: 'known' | 'speculative') =>
      honestyLabels({ confidence: { colour: 'known', sound: 'known', posture } }).map(
        (l) => l.topic,
      );
    expect(topics('speculative')).toContain('Posture');
    expect(topics('known')).not.toContain('Posture');
    expect(topics()).not.toContain('Posture');
  });

  it('is shown for Spinosaurus, whose posture is still debated', () => {
    const spino = roster.find((c) => c.id === 'spinosaurus')!;
    expect(honestyLabels(spino).map((l) => l.topic)).toContain('Posture');
  });
});
