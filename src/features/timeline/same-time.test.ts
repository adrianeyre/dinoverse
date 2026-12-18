import { describe, expect, it } from 'vitest';
import { creatures, getCreature } from '../../data';
import { neighboursOf } from '../../data/derived';
import { makeCreature } from '../../test/fixtures';
import {
  gapBetween,
  describeGap,
  gapFacts,
  justMissed,
  livedAtSameTime,
  sameTimeAs,
  timeGaps,
} from './same-time';

const span = (from: number, to: number) => ({ from, to });

describe('livedAtSameTime', () => {
  it('is true when the ranges share a stretch of time', () => {
    expect(livedAtSameTime(span(68, 66), span(70, 67))).toBe(true);
    expect(livedAtSameTime(span(70, 67), span(68, 66))).toBe(true);
  });

  it('is true when one range sits inside the other', () => {
    expect(livedAtSameTime(span(100, 60), span(80, 70))).toBe(true);
    expect(livedAtSameTime(span(80, 70), span(100, 60))).toBe(true);
  });

  it('is true for identical ranges', () => {
    expect(livedAtSameTime(span(68, 66), span(68, 66))).toBe(true);
  });

  it('is false when the ranges only touch at one end', () => {
    // One ends exactly 66 million years ago as the other begins 66 million years ago.
    expect(livedAtSameTime(span(70, 66), span(66, 60))).toBe(false);
    expect(livedAtSameTime(span(66, 60), span(70, 66))).toBe(false);
  });

  it('is false when the ranges are apart', () => {
    expect(livedAtSameTime(span(155, 145), span(68, 66))).toBe(false);
  });

  it('treats a single moment as overlapping only a range running across it', () => {
    expect(livedAtSameTime(span(67, 67), span(68, 66))).toBe(true);
    expect(livedAtSameTime(span(66, 66), span(68, 66))).toBe(false);
    expect(livedAtSameTime(span(66, 66), span(66, 66))).toBe(false);
  });

  it('leaves neighboursOf counting touching ranges, as before', () => {
    const a = makeCreature({ id: 'a', name: 'A', mya: span(70, 66), regions: ['Asia'] });
    const b = makeCreature({ id: 'b', name: 'B', mya: span(66, 60), regions: ['Asia'] });
    expect(neighboursOf(a, [a, b])).toEqual([b]);
    expect(sameTimeAs(a, [a, b])).toEqual([]);
  });
});

describe('gapBetween', () => {
  it('is the time from the older range’s end to the younger range’s start', () => {
    expect(gapBetween(span(155, 145), span(68, 66))).toBe(77);
    expect(gapBetween(span(68, 66), span(155, 145))).toBe(77);
  });

  it('is 0 for overlapping or touching ranges', () => {
    expect(gapBetween(span(70, 66), span(66, 60))).toBe(0);
    expect(gapBetween(span(100, 60), span(80, 70))).toBe(0);
  });
});

describe('sameTimeAs and justMissed', () => {
  const old = makeCreature({ id: 'old', name: 'Old', mya: span(80, 70) });
  const mid = makeCreature({ id: 'mid', name: 'Mid', mya: span(72, 66) });
  const touch = makeCreature({ id: 'touch', name: 'Touch', mya: span(66, 60) });
  const all = [touch, old, mid];

  it('lists overlapping Creatures oldest first, never the Creature itself', () => {
    expect(sameTimeAs(mid, all).map((c) => c.id)).toEqual(['old']);
    expect(sameTimeAs(old, all).map((c) => c.id)).toEqual(['mid']);
  });

  it('lists Creatures that only touch as just missed', () => {
    expect(justMissed(mid, all).map((c) => c.id)).toEqual(['touch']);
    expect(justMissed(old, all)).toEqual([]);
  });
});

describe('timeGaps', () => {
  it('works out the older and younger Creature either way round', () => {
    const stego = makeCreature({ id: 'stego', name: 'Stego', mya: span(155, 145) });
    const rex = makeCreature({ id: 'rex', name: 'Rex', mya: span(68, 66) });
    const [fromRex] = timeGaps(rex, [stego, rex]);
    const [fromStego] = timeGaps(stego, [stego, rex]);
    for (const gap of [fromRex!, fromStego!]) {
      expect(gap.older.id).toBe('stego');
      expect(gap.younger.id).toBe('rex');
      expect(gap.gap).toBe(77);
      expect(gap.youngerToToday).toBe(68);
      expect(gap.surprising).toBe(true);
    }
  });

  it('is not surprising when the younger Creature is further from us than from the older one', () => {
    const a = makeCreature({ id: 'a', name: 'A', mya: span(100, 95) });
    const b = makeCreature({ id: 'b', name: 'B', mya: span(90, 85) });
    expect(timeGaps(a, [a, b])[0]!.surprising).toBe(false);
  });

  it('leaves out overlapping and touching Creatures', () => {
    const a = makeCreature({ id: 'a', name: 'A', mya: span(70, 66) });
    const b = makeCreature({ id: 'b', name: 'B', mya: span(66, 60) });
    const c = makeCreature({ id: 'c', name: 'C', mya: span(68, 67) });
    expect(timeGaps(a, [a, b, c])).toEqual([]);
  });
});

describe('checked facts against the real roster', () => {
  const rex = getCreature('tyrannosaurus-rex')!;
  const stego = getCreature('stegosaurus')!;

  it('T. rex lived closer in time to us than to Stegosaurus', () => {
    // timeGaps, not gapFacts: the page shows only the top three, and ties are broken by id, so
    // Creatures added later (Allosaurus) can push Stegosaurus off T. rex's page.
    const fact = timeGaps(rex, creatures).find((gap) => gap.older.id === 'stegosaurus');
    expect(fact).toBeDefined();
    // Worked out by hand from the JSON: Stegosaurus's youngest fossils minus T. rex's oldest.
    expect(fact!.gap).toBe(stego.mya.to - rex.mya.from);
    expect(fact!.youngerToToday).toBe(rex.mya.from);
    expect(fact!.youngerToToday).toBeLessThan(fact!.gap);
    expect(fact!.surprising).toBe(true);
  });

  it('shows the same fact from the Stegosaurus side', () => {
    const fact = gapFacts(stego, creatures).find((gap) => gap.younger.id === 'tyrannosaurus-rex');
    expect(fact?.surprising).toBe(true);
  });

  it('only ever calls out claims the data supports', () => {
    for (const creature of creatures) {
      for (const gap of timeGaps(creature, creatures)) {
        expect(livedAtSameTime(gap.older.mya, gap.younger.mya)).toBe(false);
        expect(gap.older.mya.to).toBeGreaterThan(gap.younger.mya.from);
        expect(gap.gap).toBe(gap.older.mya.to - gap.younger.mya.from);
        expect(gap.surprising).toBe(Math.round(gap.younger.mya.from) < Math.round(gap.gap));
      }
    }
  });

  it('gives every Creature that never met another at least one fact', () => {
    for (const creature of creatures) {
      const gaps = timeGaps(creature, creatures);
      expect(gapFacts(creature, creatures).length > 0).toBe(gaps.length > 0);
    }
  });

  it('puts T. rex with Triceratops but not Velociraptor', () => {
    const ids = sameTimeAs(rex, creatures).map((c) => c.id);
    expect(ids).toContain('triceratops');
    expect(ids).not.toContain('velociraptor');
  });
});

describe('describeGap', () => {
  const rex = getCreature('tyrannosaurus-rex')!;
  const stego = getCreature('stegosaurus')!;

  it('words the surprising fact from both pages with the numbers from the data', () => {
    const fromRex = timeGaps(rex, creatures).find((gap) => gap.older.id === 'stegosaurus')!;
    const text = describeGap(rex, fromRex, 'expert');
    expect(text.headline).toBe('T. rex lived closer in time to us than to Stegosaurus!');
    expect(text.detail).toContain(`${stego.mya.to - rex.mya.from} million years`);
    expect(text.detail).toContain(`${rex.mya.from} million years ago`);
    expect(describeGap(stego, fromRex, 'easy').headline).toBe(
      'T. rex lived closer in time to you than to Stegosaurus!',
    );
  });

  it('says plainly when two Creatures never met', () => {
    const a = makeCreature({ id: 'a', name: 'Ann', mya: span(100, 95) });
    const b = makeCreature({ id: 'b', name: 'Bob', mya: span(90, 85) });
    const [gap] = timeGaps(b, [a, b]);
    expect(describeGap(b, gap!, 'expert')).toEqual({
      headline: 'Bob and Ann never met.',
      detail: 'Ann died out about 5 million years before the first Bob appeared.',
    });
  });
});
