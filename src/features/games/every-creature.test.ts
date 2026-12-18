/**
 * Every Creature can turn up in every game: each game's pool is the whole roster, and each
 * Creature has what those games need (skeleton, Fact or Fib statements, footprint, picture,
 * call, diet and stats).
 */
import { describe, expect, it } from 'vitest';
import { creatures, statements } from '../../data';
import { binFor } from './diet-sorting/logic';
import { footprintCreatures } from './footprints/footprints';
import { clueSteps } from './guess-the-dino/clues';
import { buildDeck } from './memory-match/deck';
import { playableSkeletons } from './skeletons/skeletons';
import { seededRandom } from '../quiz/generate';

const ids = creatures.map((creature) => creature.id).sort();

describe('every Creature is in every game', () => {
  it('has a skeleton to dig up (Fossil Dig) and build (Build a Dinosaur)', () => {
    expect(
      playableSkeletons()
        .map((s) => s.creatureId)
        .sort(),
    ).toEqual(ids);
  });

  it('has a fact and a fib in Fact or Fib?', () => {
    for (const id of ids) {
      const about = statements.filter((statement) => statement.creatures.includes(id));
      expect(
        about.some((statement) => statement.fact),
        `${id} has a fact`,
      ).toBe(true);
      expect(
        about.some((statement) => !statement.fact),
        `${id} has a fib`,
      ).toBe(true);
    }
  });

  it('leaves tracks in Footprint Tracker and can be guessed in Guess the Dino', () => {
    expect(
      footprintCreatures()
        .map((c) => c.id)
        .sort(),
    ).toEqual(ids);
    for (const creature of creatures) {
      const clues = clueSteps(creature, 'expert').flatMap((step) => step.clues.map((c) => c.kind));
      expect(clues, creature.id).toEqual(
        expect.arrayContaining(['silhouette', 'footprint', 'roar']),
      );
    }
  });

  it('can be dealt in Memory Match, Diet Sorting and Top Trumps', () => {
    const dealt = new Set(
      Array.from({ length: 400 }, (_, seed) =>
        buildDeck('expert', seededRandom(seed)).map((card) => card.creatureId),
      ).flat(),
    );
    expect([...dealt].sort()).toEqual(ids);
    for (const creature of creatures) {
      expect(binFor(creature.diet), creature.id).toBeTruthy();
      expect(creature.stats.speedKph, creature.id).toBeGreaterThan(0);
      expect(creature.size.weightKg, creature.id).toBeGreaterThan(0);
      expect(creature.size.lengthM, creature.id).toBeGreaterThan(0);
    }
  });
});
