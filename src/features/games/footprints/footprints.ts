/**
 * Shared helpers for the clue and footprint games: Guess the Dino (G3), Memory Match (G5) and
 * Footprint Tracker (G7). Everything here is derived from Creature data, never hard-coded per
 * Creature.
 */
import { creatures as allCreatures } from '../../../data';
import type { Creature } from '../../../data/schema';
import type { Level } from '../../../lib/storage/state';
import { shuffle, type Random } from '../../quiz/generate';

export type FootprintCreature = Creature & { footprint: NonNullable<Creature['footprint']> };

export const hasFootprint = (creature: Creature): creature is FootprintCreature =>
  Boolean(creature.footprint);

/** Creatures with a footprint drawing, for the footprint games. */
export const footprintCreatures = (all: readonly Creature[] = allCreatures) =>
  all.filter(hasFootprint);

/** The answer plus up to `count - 1` other Creatures from the pool, in a random order. */
export function pickOptions<T extends { id: string }>(
  answer: T,
  pool: readonly T[],
  count: number,
  random: Random,
): T[] {
  const others = shuffle(
    pool.filter((item) => item.id !== answer.id),
    random,
  ).slice(0, Math.max(0, count - 1));
  return shuffle([answer, ...others], random);
}

/**
 * Leaves the answer and one other option the child has not tried yet, so a child who is stuck
 * has fewer to choose from. Options already tried stay, so the board does not jump about.
 */
export function fewerOptions<T extends { id: string }>(
  options: readonly T[],
  answerId: string,
  tried: ReadonlySet<string>,
): T[] {
  let spare = 1;
  return options.filter((option) => {
    if (option.id === answerId || tried.has(option.id)) return true;
    if (spare > 0) {
      spare -= 1;
      return true;
    }
    return false;
  });
}

const DIET_HINT: Record<Creature['diet'], Record<Level, string>> = {
  herbivore: { easy: 'It ate plants.', expert: 'It was a herbivore (a plant-eater).' },
  carnivore: { easy: 'It ate meat.', expert: 'It was a carnivore (a meat-eater).' },
  omnivore: {
    easy: 'It ate plants and meat.',
    expert: 'It was an omnivore (it ate plants and meat).',
  },
  piscivore: { easy: 'It ate fish.', expert: 'It was a piscivore (a fish-eater).' },
};

const GROUP_HINT: Record<Creature['group'], Record<Level, string>> = {
  dinosaur: { easy: '', expert: '' },
  pterosaur: {
    easy: 'It could fly.',
    expert: 'It was a pterosaur: a flying reptile, not a dinosaur.',
  },
  'marine reptile': {
    easy: 'It swam in the sea.',
    expert: 'It was a marine reptile: it swam in the sea and was not a dinosaur.',
  },
};

/** A size, diet and time clue, worded for the Level. */
export function factHint(creature: Creature, level: Level): string {
  const length = creature.size.lengthM;
  const parts =
    level === 'easy'
      ? [
          DIET_HINT[creature.diet].easy,
          GROUP_HINT[creature.group].easy,
          `It was about ${length} metres long.`,
        ]
      : [
          DIET_HINT[creature.diet].expert,
          GROUP_HINT[creature.group].expert,
          `It was about ${length} metres long and lived in the ${creature.period}, about ${creature.mya.from} million years ago.`,
        ];
  return parts.filter(Boolean).join(' ');
}

/** A clue about the shape of a footprint, from its description. */
export function footprintHint(creature: FootprintCreature, level: Level): string {
  const shape = creature.footprint.alt.replace(/^A /, 'a ').replace(/^Two /, 'two ');
  return level === 'easy'
    ? `Look at the shape. It is ${shape}`
    : `Look closely at the print: it is ${shape} Which Creature had feet like that?`;
}
