import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../quiz/generate';
import {
  PAIRS,
  allFound,
  buildDeck,
  flipCard,
  hideOpen,
  initialMatchState,
  type Card,
  type MatchState,
} from './deck';

const countBy = (deck: Card[], key: (card: Card) => string) =>
  deck.reduce<Record<string, number>>((acc, card) => {
    acc[key(card)] = (acc[key(card)] ?? 0) + 1;
    return acc;
  }, {});

describe('Memory Match deck (G5)', () => {
  it('has a smaller grid at Easy', () => {
    expect(PAIRS).toEqual({ easy: 3, expert: 6 });
    expect(buildDeck('easy', seededRandom(1))).toHaveLength(6);
    expect(buildDeck('expert', seededRandom(1))).toHaveLength(12);
  });

  it('pairs each Creature picture with its name (Easy) or name or footprint (Expert)', () => {
    const easy = buildDeck('easy', seededRandom(2));
    expect(Object.values(countBy(easy, (card) => card.creatureId))).toEqual([2, 2, 2]);
    expect(easy.every((card) => card.face !== 'footprint')).toBe(true);
    expect(easy.filter((card) => card.face === 'picture')).toHaveLength(3);

    const expert = buildDeck('expert', seededRandom(2));
    const faces = countBy(expert, (card) => card.face);
    expect(faces.picture).toBe(6);
    expect(faces.footprint).toBe(3);
    expect(faces.name).toBe(3);
  });

  it('matches a pair, lets a miss turn back, and ignores matched cards', () => {
    const deck: Card[] = [
      { id: 'a-picture', creatureId: 'a', face: 'picture' },
      { id: 'b-name', creatureId: 'b', face: 'name' },
      { id: 'a-name', creatureId: 'a', face: 'name' },
      { id: 'b-picture', creatureId: 'b', face: 'picture' },
    ];
    let state: MatchState = initialMatchState;
    const flip = (id: string) => {
      const result = flipCard(state, deck, id);
      state = result.state;
      return result.event;
    };
    expect(flip('a-picture')).toBe('flipped');
    expect(flip('a-picture')).toBe('ignored');
    expect(flip('b-name')).toBe('miss');
    expect(state.open).toEqual(['a-picture', 'b-name']);
    expect(hideOpen(state).open).toEqual([]);
    // Tapping any card turns the unmatched pair back straight away.
    expect(flip('a-picture')).toBe('flipped');
    expect(state.open).toEqual(['a-picture']);
    expect(flip('a-name')).toBe('match');
    expect(flip('a-picture')).toBe('ignored');
    expect(flip('b-name')).toBe('flipped');
    expect(flip('b-picture')).toBe('match');
    expect(allFound(state, deck)).toBe(true);
    expect(state.tries).toBe(3);
  });
});
