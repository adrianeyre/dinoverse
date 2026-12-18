/**
 * Pure helpers for the interactive timeline (#71, PRD §8.4 T1). Everything is worked out from
 * each Creature's `mya` range and from periods.json, never from hard-coded Creatures.
 */
import type { Creature, Period } from '../../data/schema';
import { ERAS, type Era } from '../../data/derived';

/** The left (oldest) and right (newest) ends of the timeline, in millions of years ago. */
export const TIMELINE_START = 252;
export const TIMELINE_END = 66;

export interface Range {
  /** Older end, millions of years ago. */
  from: number;
  /** Newer end, millions of years ago. */
  to: number;
}

/** The era (Triassic, Jurassic or Cretaceous) a sub-period belongs to, from its name. */
export const eraOfPeriod = (period: Pick<Period, 'name'>): Era | undefined =>
  ERAS.find((era) => period.name.includes(era));

/** Each era's span, from the sub-periods in periods.json. */
export function eraRanges(periods: Period[]): Record<Era, Range> {
  const ranges = {} as Record<Era, Range>;
  for (const era of ERAS) {
    const parts = periods.filter((period) => eraOfPeriod(period) === era);
    ranges[era] = {
      from: Math.max(...parts.map((period) => period.fromMya)),
      to: Math.min(...parts.map((period) => period.toMya)),
    };
  }
  return ranges;
}

/** True when the Creature was alive at this time. */
export const isAliveAt = (creature: Pick<Creature, 'mya'>, mya: number) =>
  creature.mya.from >= mya && mya >= creature.mya.to;

/** The Creatures alive at this time, oldest first. */
export function aliveAt<T extends Pick<Creature, 'mya'>>(creatures: T[], mya: number): T[] {
  return creatures
    .filter((creature) => isAliveAt(creature, mya))
    .sort((a, b) => b.mya.from - a.mya.from);
}

/**
 * The sub-period at this time. A boundary belongs to the older sub-period's end, except the very
 * oldest point, which belongs to the first sub-period; times beyond either end are clamped.
 */
export function periodAt(periods: Period[], mya: number): Period | undefined {
  const sorted = [...periods].sort((a, b) => b.fromMya - a.fromMya);
  const first = sorted[0];
  if (!first) return undefined;
  if (mya >= first.fromMya) return first;
  return sorted.find((period) => mya < period.fromMya && mya >= period.toMya) ?? sorted.at(-1);
}

/** The era at this time. */
export const eraAt = (periods: Period[], mya: number): Era | undefined => {
  const period = periodAt(periods, mya);
  return period ? eraOfPeriod(period) : undefined;
};

/** The Creatures that lived at any time during the era, from their `mya` ranges. */
export function creaturesInEra<T extends Pick<Creature, 'mya'>>(
  creatures: T[],
  periods: Period[],
  era: Era,
): T[] {
  const range = eraRanges(periods)[era];
  return creatures.filter(
    (creature) => creature.mya.from > range.to && range.from > creature.mya.to,
  );
}

/** "150 million years ago, Late Jurassic". */
export function describeTime(periods: Period[], mya: number): string {
  const period = periodAt(periods, mya);
  const when = `${mya} million years ago`;
  return period ? `${when}, ${period.name}` : when;
}

/**
 * Where the scrubber starts: the whole-million-year time within the range when the most
 * Creatures were alive (the oldest such time on a tie), or the middle of the range if none.
 */
export function busiestTime(creatures: Pick<Creature, 'mya'>[], range: Range): number {
  const oldest = Math.floor(range.from);
  const newest = Math.ceil(range.to);
  let best = Math.round((range.from + range.to) / 2);
  let bestCount = 0;
  for (let mya = oldest; mya >= newest; mya--) {
    const count = creatures.filter((creature) => isAliveAt(creature, mya)).length;
    if (count > bestCount) {
      best = mya;
      bestCount = count;
    }
  }
  return best;
}

/** How far along the range a time sits, from 0 (oldest, left) to 1 (newest, right). */
export const fractionOf = (range: Range, mya: number) =>
  (range.from - mya) / (range.from - range.to);

/** The time at a fraction along the range, rounded to a whole million years and clamped. */
export function timeAtFraction(range: Range, fraction: number): number {
  const clamped = Math.min(1, Math.max(0, fraction));
  const mya = Math.round(range.from - clamped * (range.from - range.to));
  return Math.min(Math.floor(range.from), Math.max(Math.ceil(range.to), mya));
}

/** True at the very end of the Cretaceous, when the gentle extinction story is shown (T4). */
export const isEndOfCretaceous = (mya: number) => mya <= TIMELINE_END;

/** The gentle extinction explanation (T4), in Easy and Expert wording. No frightening detail. */
export const EXTINCTION_TEXT = {
  easy: 'About 66 million years ago, a huge space rock hit the Earth and the weather changed. Many animals, including the big dinosaurs, slowly died out. But not all dinosaurs! Birds are dinosaurs, so their great-great-great-grandchildren are still here today.',
  expert:
    'About 66 million years ago, a space rock about 10 kilometres wide landed near what is now Mexico. Dust spread through the sky and blocked some of the sunlight for years, so the weather grew cooler and many plants struggled to grow. Over a long time, many kinds of animals died out, including the big dinosaurs, the pterosaurs and the great sea reptiles. Scientists call this a mass extinction. But some animals made it through: small mammals, turtles, crocodiles and one group of feathered dinosaurs. Those dinosaurs were the birds, so every bird you see today is a living dinosaur!',
} as const;
