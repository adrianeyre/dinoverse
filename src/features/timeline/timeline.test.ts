import { describe, expect, it } from 'vitest';
import { creatures, periods } from '../../data';
import { makeCreature } from '../../test/fixtures';
import {
  TIMELINE_END,
  TIMELINE_START,
  aliveAt,
  busiestTime,
  creaturesInEra,
  describeTime,
  eraAt,
  eraRanges,
  fractionOf,
  isEndOfCretaceous,
  periodAt,
  timeAtFraction,
} from './timeline';

const stego = makeCreature({
  id: 'stego',
  name: 'Stego',
  period: 'Late Jurassic',
  mya: { from: 155, to: 150 },
});
const rex = makeCreature({ id: 'rex', name: 'Rex', mya: { from: 68, to: 66 } });
const coelo = makeCreature({
  id: 'coelo',
  name: 'Coelo',
  period: 'Late Triassic',
  mya: { from: 216, to: 203 },
});
// Straddles two eras: it belongs to both.
const bridge = makeCreature({ id: 'bridge', name: 'Bridge', mya: { from: 150, to: 140 } });
const sample = [rex, stego, coelo, bridge];

describe('periodAt and eraAt', () => {
  it('finds the sub-period from periods.json', () => {
    expect(periodAt(periods, 150)?.name).toBe('Late Jurassic');
    expect(periodAt(periods, 66)?.name).toBe('Late Cretaceous');
    expect(periodAt(periods, 252)?.name).toBe('Early Triassic');
    expect(periodAt(periods, 145)?.name).toBe('Late Jurassic');
    expect(periodAt(periods, 144)?.name).toBe('Early Cretaceous');
    expect(eraAt(periods, 210)).toBe('Triassic');
    expect(eraAt(periods, 100)).toBe('Cretaceous');
  });

  it('describes a time for the scrubber', () => {
    expect(describeTime(periods, 150)).toBe('150 million years ago, Late Jurassic');
  });

  it('works out each era span from the sub-periods', () => {
    const ranges = eraRanges(periods);
    expect(ranges.Triassic).toEqual({ from: 251.9, to: 201.4 });
    expect(ranges.Jurassic).toEqual({ from: 201.4, to: 145 });
    expect(ranges.Cretaceous).toEqual({ from: 145, to: 66 });
  });
});

describe('aliveAt', () => {
  it('uses each Creature’s mya range, inclusive at both ends', () => {
    expect(aliveAt(sample, 150).map((c) => c.id)).toEqual(['stego', 'bridge']);
    expect(aliveAt(sample, 66).map((c) => c.id)).toEqual(['rex']);
    expect(aliveAt(sample, 100)).toEqual([]);
  });

  it('shows Jurassic Creatures at 150 mya in the real roster, and not T. rex', () => {
    const ids = aliveAt(creatures, 150).map((c) => c.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(ids).not.toContain('tyrannosaurus-rex');
    for (const creature of aliveAt(creatures, 150)) expect(creature.period).toMatch(/Jurassic/);
  });
});

describe('creaturesInEra', () => {
  it('includes every Creature whose range overlaps the era', () => {
    expect(creaturesInEra(sample, periods, 'Triassic').map((c) => c.id)).toEqual(['coelo']);
    expect(creaturesInEra(sample, periods, 'Jurassic').map((c) => c.id)).toEqual([
      'stego',
      'bridge',
    ]);
    expect(creaturesInEra(sample, periods, 'Cretaceous').map((c) => c.id)).toEqual([
      'rex',
      'bridge',
    ]);
    expect(creaturesInEra([rex], periods, 'Triassic')).toEqual([]);
  });
});

describe('scrubber maths', () => {
  const whole = { from: TIMELINE_START, to: TIMELINE_END };

  it('starts where the most Creatures were alive', () => {
    expect(busiestTime([stego, bridge, rex], whole)).toBe(150);
    expect(busiestTime([], { from: 100, to: 66 })).toBe(83);
  });

  it('turns pointer positions into whole million years and back', () => {
    expect(timeAtFraction(whole, 0)).toBe(252);
    expect(timeAtFraction(whole, 1)).toBe(66);
    expect(timeAtFraction(whole, 2)).toBe(66);
    expect(timeAtFraction(whole, 0.5)).toBe(159);
    expect(fractionOf(whole, 66)).toBe(1);
  });

  it('knows the end of the Cretaceous', () => {
    expect(isEndOfCretaceous(66)).toBe(true);
    expect(isEndOfCretaceous(67)).toBe(false);
  });
});
