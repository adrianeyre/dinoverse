/**
 * Footprint Tracker (G7): which Creatures leave tracks in each round, and the hints after a miss.
 */
import type { Level } from '../../../lib/storage/state';
import { shuffle, type Random } from '../../quiz/generate';
import {
  factHint,
  footprintCreatures,
  footprintHint,
  pickOptions,
  type FootprintCreature,
} from '../footprints/footprints';

export const TRACKER_ROUNDS: Record<Level, number> = { easy: 3, expert: 5 };
export const TRACKER_OPTIONS: Record<Level, number> = { easy: 3, expert: 5 };

/** How many prints make up the muddy trail. */
export const TRAIL_LENGTH = 6;

export interface TrackRound {
  creature: FootprintCreature;
  options: FootprintCreature[];
}

export function buildTrackRounds(
  level: Level,
  random: Random,
  pool: readonly FootprintCreature[] = footprintCreatures(),
): TrackRound[] {
  return shuffle(pool, random)
    .slice(0, TRACKER_ROUNDS[level])
    .map((creature) => ({
      creature,
      options: pickOptions(creature, pool, TRACKER_OPTIONS[level], random),
    }));
}

/**
 * The hint after each miss: first about the shape of the print, then about the Creature's
 * size and diet (with fewer options). After that the Creature is revealed.
 */
export function trackerHint(creature: FootprintCreature, level: Level, misses: number): string {
  if (misses <= 0) return '';
  if (misses === 1) return footprintHint(creature, level);
  return factHint(creature, level);
}

/** Misses before the Creature is revealed kindly. */
export const MAX_MISSES = 3;

/** Where each print sits on the trail: alternating left and right, slightly turned. */
export function trailPrints(count = TRAIL_LENGTH) {
  return Array.from({ length: count }, (_, i) => {
    const left = i % 2 === 0;
    return {
      x: left ? 30 : 58,
      y: 100 - ((i + 1) * 100) / (count + 1),
      rotate: left ? -10 : 10,
    };
  });
}
