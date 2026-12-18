/**
 * Guess the Dino (G3): the clues for each round, and how they get easier after each miss.
 *
 * Order of clues: the first picture clue (a silhouette, or the footprint on alternate rounds),
 * then the other picture clue and any roar, then a size, diet and time clue, then fewer options
 * to choose from. After that the Creature is revealed kindly.
 */
import { creatures as allCreatures } from '../../../data';
import type { Creature } from '../../../data/schema';
import type { Level } from '../../../lib/storage/state';
import { SOUND_HONESTY_LABEL } from '../../dinosaurs/sound-label';
import { shuffle, type Random } from '../../quiz/generate';
import { factHint, pickOptions } from '../footprints/footprints';

/** Always shown with a roar clue: nobody has heard a real one (A1, §4, §9.3). */
export const ROAR_LABEL = SOUND_HONESTY_LABEL;

export type Clue =
  | { kind: 'silhouette'; file: string; alt: string }
  | { kind: 'footprint'; file: string; alt: string }
  | { kind: 'roar'; file: string; description: string; label: typeof ROAR_LABEL }
  | { kind: 'fact'; text: string };

export interface ClueStep {
  clues: Clue[];
  /** Take away some of the options the child has not tried. */
  fewerOptions?: boolean;
}

export const ROUNDS: Record<Level, number> = { easy: 3, expert: 5 };
export const OPTIONS: Record<Level, number> = { easy: 4, expert: 6 };

/** The Creature's self-made call (A1, `sounds.call`), if it has one, for the roar clue. */
export function roarAudioOf(creature: Creature): { file: string; description: string } | undefined {
  const call = creature.sounds?.call;
  return call ? { file: call.file, description: call.description } : undefined;
}

export const roarClue = ({ file, description }: { file: string; description: string }): Clue => ({
  kind: 'roar',
  file,
  description,
  label: ROAR_LABEL,
});

const SILHOUETTE_ALT = 'A black shadow of a Creature, seen from the side.';

/** The clue steps for one Creature. Step 0 is shown at the start; each miss adds the next. */
export function clueSteps(
  creature: Creature,
  level: Level,
  startWith: 'silhouette' | 'footprint' = 'silhouette',
): ClueStep[] {
  const silhouette: Clue = { kind: 'silhouette', file: creature.image.file, alt: SILHOUETTE_ALT };
  const footprint: Clue | null = creature.footprint
    ? { kind: 'footprint', file: creature.footprint.file, alt: creature.footprint.alt }
    : null;
  const first = startWith === 'footprint' && footprint ? footprint : silhouette;
  const second = first === silhouette ? footprint : silhouette;
  const roar = roarAudioOf(creature);

  const steps: ClueStep[] = [{ clues: [first] }];
  const more = [second, roar ? roarClue(roar) : null].filter((clue): clue is Clue => !!clue);
  if (more.length > 0) steps.push({ clues: more });
  steps.push({ clues: [{ kind: 'fact', text: factHint(creature, level) }] });
  steps.push({ clues: [], fewerOptions: true });
  return steps;
}

/** Every clue shown after `misses` wrong guesses, and whether the options are fewer. */
export function cluesAfter(steps: ClueStep[], misses: number) {
  const shown = steps.slice(0, misses + 1);
  return {
    clues: shown.flatMap((step) => step.clues),
    fewerOptions: shown.some((step) => step.fewerOptions),
  };
}

/** True when there are no clues left to give, so the next miss reveals the Creature. */
export const outOfClues = (steps: ClueStep[], misses: number) => misses >= steps.length;

export interface GuessRound {
  creature: Creature;
  options: Creature[];
  steps: ClueStep[];
}

/** The rounds for one game: different Creatures each round, with their options and clues. */
export function buildRounds(
  level: Level,
  random: Random,
  pool: readonly Creature[] = allCreatures,
): GuessRound[] {
  return shuffle(pool, random)
    .slice(0, ROUNDS[level])
    .map((creature, index) => ({
      creature,
      options: pickOptions(creature, pool, OPTIONS[level], random),
      steps: clueSteps(creature, level, index % 2 === 1 ? 'footprint' : 'silhouette'),
    }));
}
