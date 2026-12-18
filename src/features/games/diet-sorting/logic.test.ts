import { describe, expect, it } from 'vitest';
import { creatures } from '../../../data';
import { DIETS } from '../../../data/constants';
import { makeCreature } from '../../../test/fixtures';
import { seededRandom } from '../../quiz/generate';
import {
  BINS,
  TEETH,
  binFor,
  dealCards,
  hintMessage,
  sortedMessage,
  teethClue,
  teethOf,
} from './logic';

const omnivore = makeCreature({ id: 'omnisaurus', name: 'Omnisaurus', diet: 'omnivore' });

describe('Diet Sorting rules (G4)', () => {
  it('puts every diet in a basket, with fish-eaters among the meat-eaters', () => {
    expect(binFor('herbivore')).toBe('plants');
    expect(binFor('carnivore')).toBe('meat');
    expect(binFor('piscivore')).toBe('meat');
    expect(binFor('omnivore')).toBe('both');
    for (const diet of DIETS) expect(BINS.map((bin) => bin.id)).toContain(binFor(diet));
  });

  it('always shows all three baskets', () => {
    expect(BINS.map((bin) => bin.label)).toEqual(['Plant-eater', 'Meat-eater', 'Eats both']);
  });

  it('sorts a future omnivore Creature into "Eats both" with mixed teeth', () => {
    expect(binFor(omnivore.diet)).toBe('both');
    expect(teethOf(omnivore)).toBe('mixed');
    expect(sortedMessage(omnivore, 'expert')).toBe(
      'Yes! Omnisaurus was an omnivore: it ate both plants and meat.',
    );
    expect(sortedMessage(omnivore, 'easy')).toBe('Yes! Omnisaurus ate both plants and meat.');
  });

  it('explains kindly that fish is meat too', () => {
    const spinosaurus = creatures.find((creature) => creature.id === 'spinosaurus')!;
    expect(sortedMessage(spinosaurus, 'easy')).toMatch(/Fish is meat too/);
    expect(sortedMessage(spinosaurus, 'expert')).toMatch(/piscivore.*Fish is meat too/);
  });

  it('gives a gentle teeth hint, never "wrong"', () => {
    for (const creature of creatures) {
      const hint = hintMessage(creature, 'easy');
      expect(hint).toMatch(/Look at the teeth/);
      expect(hint).not.toMatch(/wrong/i);
    }
  });

  it('shows Pteranodon with a toothless beak, and every teeth picture is credited', () => {
    expect(teethOf({ id: 'pteranodon', diet: 'piscivore' })).toBe('beak');
    expect(teethOf({ id: 'spinosaurus', diet: 'piscivore' })).toBe('cone');
    expect(teethOf({ id: 'tyrannosaurus-rex', diet: 'carnivore' })).toBe('blade');
    for (const creature of creatures) expect(teethClue(creature, 'expert')).toBeTruthy();
    for (const teeth of Object.values(TEETH)) expect(teeth.file).toMatch(/^images\/games\/teeth\//);
  });

  it('deals about 4 cards at Easy, covering every basket that has Creatures', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const cards = dealCards(creatures, 'easy', seededRandom(seed));
      expect(cards).toHaveLength(4);
      expect(new Set(cards.map((card) => card.id)).size).toBe(4);
      expect(cards.some((card) => binFor(card.diet) === 'plants')).toBe(true);
      expect(cards.some((card) => binFor(card.diet) === 'meat')).toBe(true);
      if (creatures.some((creature) => binFor(creature.diet) === binFor('omnivore'))) {
        expect(cards.some((card) => binFor(card.diet) === binFor('omnivore'))).toBe(true);
      }
    }
    // A roster with no omnivores still deals one as soon as one joins.
    const noOmnivores = creatures.filter((c) => binFor(c.diet) !== binFor('omnivore'));
    const withOmnivore = dealCards([...noOmnivores, omnivore], 'easy', seededRandom(3));
    expect(withOmnivore.map((card) => card.id)).toContain('omnisaurus');
  });

  it('deals 12 cards at Expert, and every Creature can be dealt', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 300; seed++) {
      const cards = dealCards(creatures, 'expert', seededRandom(seed));
      expect(cards).toHaveLength(Math.min(12, creatures.length));
      expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
      cards.forEach((card) => seen.add(card.id));
    }
    expect([...seen].sort()).toEqual(creatures.map((c) => c.id).sort());
  });
});
