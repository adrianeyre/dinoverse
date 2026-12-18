/**
 * Memory Match (G5): building the deck and turning cards over. Each pair is a Creature's
 * picture and its name, or at Expert Level sometimes its footprint.
 */
import { creatures as allCreatures } from '../../../data';
import type { Creature } from '../../../data/schema';
import type { Level } from '../../../lib/storage/state';
import { shuffle, type Random } from '../../quiz/generate';

/** Smaller grid at Easy: 3 pairs (6 cards); Expert: 6 pairs (12 cards). */
export const PAIRS: Record<Level, number> = { easy: 3, expert: 6 };

export type Face = 'picture' | 'name' | 'footprint';

export interface Card {
  id: string;
  creatureId: string;
  face: Face;
}

export function buildDeck(
  level: Level,
  random: Random,
  pool: readonly Creature[] = allCreatures,
): Card[] {
  const chosen = shuffle(pool, random).slice(0, PAIRS[level]);
  let footprints = 0;
  const cards = chosen.flatMap((creature): Card[] => {
    // At Expert, about half the pairs match a picture to a footprint instead of a name.
    const useFootprint =
      level === 'expert' && Boolean(creature.footprint) && footprints < chosen.length / 2;
    if (useFootprint) footprints += 1;
    const partner: Face = useFootprint ? 'footprint' : 'name';
    return [
      { id: `${creature.id}-picture`, creatureId: creature.id, face: 'picture' },
      { id: `${creature.id}-${partner}`, creatureId: creature.id, face: partner },
    ];
  });
  return shuffle(cards, random);
}

export interface MatchState {
  /** Cards face up but not yet matched: at most two. */
  open: string[];
  /** Creature ids whose pair has been found. */
  matched: string[];
  /** How many pairs of cards have been turned over. */
  tries: number;
}

export const initialMatchState: MatchState = { open: [], matched: [], tries: 0 };

export type FlipEvent = 'ignored' | 'flipped' | 'match' | 'miss';

/**
 * Turns a card over. When two unmatched cards are already showing, they turn back first, so
 * the child is never stuck waiting.
 */
export function flipCard(
  state: MatchState,
  deck: readonly Card[],
  cardId: string,
): { state: MatchState; event: FlipEvent } {
  const card = deck.find((item) => item.id === cardId);
  const waiting = state.open.length >= 2;
  if (
    !card ||
    state.matched.includes(card.creatureId) ||
    (!waiting && state.open.includes(cardId))
  ) {
    return { state, event: 'ignored' };
  }
  const open = waiting ? [cardId] : [...state.open, cardId];
  if (open.length < 2) return { state: { ...state, open }, event: 'flipped' };
  const first = deck.find((item) => item.id === open[0])!;
  const tries = state.tries + 1;
  if (first.creatureId === card.creatureId) {
    return {
      state: { open: [], matched: [...state.matched, card.creatureId], tries },
      event: 'match',
    };
  }
  return { state: { ...state, open, tries }, event: 'miss' };
}

/** Turns an unmatched pair back face down. */
export const hideOpen = (state: MatchState): MatchState =>
  state.open.length === 2 ? { ...state, open: [] } : state;

export const isFaceUp = (state: MatchState, card: Card) =>
  state.open.includes(card.id) || state.matched.includes(card.creatureId);

export const allFound = (state: MatchState, deck: readonly Card[]) =>
  state.matched.length * 2 === deck.length;
