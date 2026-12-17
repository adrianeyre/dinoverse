/**
 * "Who lived at the same time?" (#73, PRD §8.4 T3). Everything here is worked out from each
 * Creature's `mya` range, so the facts are checked by the data and never hand-written.
 *
 * A range is `{ from, to }` in millions of years ago, with `from` (the oldest fossils) ≥ `to`
 * (the youngest fossils).
 *
 * **What "at the same time" means.** Two ranges overlap only when they share some stretch of
 * time: `a.from > b.to && b.from > a.to`. Ranges that only *touch* do not count. For example,
 * if one Creature's youngest fossils are 66 million years old and another's oldest fossils are
 * also 66 million years old, there is no stretch of time when both are known to be alive, so we
 * do not say they lived at the same time. A range of a single moment (from = to) can therefore
 * only overlap a range that runs across that moment.
 *
 * This is stricter than `neighboursOf` in data/derived.ts, which counts touching ranges as
 * neighbours. That behaviour is deliberately left alone.
 */
import type { Creature } from '../../data/schema';

type Span = Creature['mya'];
type Dated = Pick<Creature, 'id' | 'mya'>;

/** True when the two ranges share some stretch of time. Touching ends do not count. */
export const livedAtSameTime = (a: Span, b: Span) => a.from > b.to && b.from > a.to;

/** The other Creatures whose ranges overlap this one's, oldest first, then by name order given. */
export function sameTimeAs<T extends Dated>(creature: Dated, all: T[]): T[] {
  return all
    .filter((other) => other.id !== creature.id && livedAtSameTime(other.mya, creature.mya))
    .sort((a, b) => b.mya.from - a.mya.from);
}

/** Millions of years between two ranges: 0 when they overlap or touch. */
export const gapBetween = (a: Span, b: Span) =>
  Math.max(0, Math.max(a.to, b.to) - Math.min(a.from, b.from));

export interface TimeGap<T extends Dated> {
  /** The Creature that lived first. */
  older: T;
  /** The Creature that lived later. */
  younger: T;
  /** Millions of years from the older one's youngest fossils to the younger one's oldest. */
  gap: number;
  /**
   * Millions of years from the younger one's *oldest* fossils to today. Using the oldest end
   * keeps the claim true for every one of them, not just the last.
   */
  youngerToToday: number;
  /**
   * True when the younger Creature lived closer in time to us than to the older one, for
   * example "T. rex lived closer in time to us than to Stegosaurus". Compared in whole millions
   * of years, so the numbers shown to the child never look equal.
   */
  surprising: boolean;
}

/** One Creature against every Creature it never met, biggest gap first. */
export function timeGaps<T extends Dated>(creature: T, all: T[]): TimeGap<T>[] {
  return all
    .filter(
      (other) =>
        other.id !== creature.id &&
        !livedAtSameTime(other.mya, creature.mya) &&
        gapBetween(other.mya, creature.mya) > 0,
    )
    .map((other) => {
      const [older, younger] =
        other.mya.to >= creature.mya.from ? [other, creature] : [creature, other];
      const gap = gapBetween(older.mya, younger.mya);
      const youngerToToday = younger.mya.from;
      return {
        older,
        younger,
        gap,
        youngerToToday,
        surprising: Math.round(youngerToToday) < Math.round(gap),
      };
    })
    .sort((a, b) => b.gap - a.gap || a.older.id.localeCompare(b.older.id));
}

/** The gaps worth calling out: the surprising ones, or else the single biggest gap. */
export function gapFacts<T extends Dated>(creature: T, all: T[], limit = 3): TimeGap<T>[] {
  const gaps = timeGaps(creature, all);
  const surprising = gaps.filter((gap) => gap.surprising);
  return surprising.length > 0 ? surprising.slice(0, limit) : gaps.slice(0, 1);
}

/** Whole millions of years, for showing to a child. */
export const roundMya = (value: number) => Math.round(value);

/** Creatures whose ranges only touch this one's: they "just missed" each other. */
export function justMissed<T extends Dated>(creature: Dated, all: T[]): T[] {
  return all.filter(
    (other) =>
      other.id !== creature.id &&
      !livedAtSameTime(other.mya, creature.mya) &&
      gapBetween(other.mya, creature.mya) === 0,
  );
}

export interface GapText {
  headline: string;
  detail: string;
}

type Named = Dated & Pick<Creature, 'name' | 'nickname'>;
const nameOf = (creature: Named) => creature.nickname ?? creature.name;

/** The words for one gap fact, seen from `creature`'s page. Every number comes from the data. */
export function describeGap(
  creature: Named,
  { older, younger, gap, youngerToToday, surprising }: TimeGap<Named>,
  level: 'easy' | 'expert',
): GapText {
  const o = nameOf(older);
  const y = nameOf(younger);
  const years = `${roundMya(gap)} million years`;
  const today = `${roundMya(youngerToToday)} million years`;
  if (!surprising) {
    return {
      headline: `${nameOf(creature)} and ${nameOf(creature.id === older.id ? younger : older)} never met.`,
      detail:
        level === 'easy'
          ? `${o} was gone ${years} before ${y} came along.`
          : `${o} died out about ${years} before the first ${y} appeared.`,
    };
  }
  return {
    headline:
      level === 'easy'
        ? `${y} lived closer in time to you than to ${o}!`
        : `${y} lived closer in time to us than to ${o}!`,
    detail:
      level === 'easy'
        ? `${o} was gone ${years} before ${y} came along. ${y} lived ${today} ago. That is less time!`
        : `${o} died out about ${years} before the first ${y}. The first ${y} lived about ${today} ago, so less time has passed since then.`,
  };
}
