import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { creatures } from '../../../data';
import type { Creature } from '../../../data/schema';
import { useSavedState } from '../../../lib/storage/store';
import { makeCreature } from '../../../test/fixtures';
import { DietSorting } from './DietSortingGame';
import { binFor, getBin } from './logic';

const byName = (roster: Creature[], name: string) =>
  roster.find((creature) => (creature.nickname ?? creature.name) === name)!;

/** The pick buttons of the cards still to sort. */
const cardButtons = () =>
  within(screen.getByRole('list', { name: 'Creatures to sort' }))
    .queryAllByRole('button')
    .filter((button) => button.hasAttribute('aria-pressed'));

/** Sorts every card into its right basket by tapping the card and then the basket. */
async function sortAll(roster: Creature[]) {
  const user = userEvent.setup();
  for (let card = cardButtons()[0]; card; card = cardButtons()[0]) {
    const creature = byName(roster, card.textContent ?? '');
    await user.click(card);
    expect(card).toHaveAttribute('aria-pressed', 'true');
    const bin = getBin(binFor(creature.diet));
    await user.click(
      screen.getByRole('button', { name: new RegExp(`in the ${bin.label} basket`) }),
    );
  }
}

describe('Diet Sorting game (G4)', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it('is played to the end with taps, with three baskets, and completes once', async () => {
    const complete = vi.fn();
    render(<DietSorting level="expert" complete={complete} seed={4} />);
    expect(cardButtons()).toHaveLength(Math.min(12, creatures.length));
    for (const label of ['Plant-eater', 'Meat-eater', 'Eats both']) {
      expect(screen.getByRole('button', { name: `${label} basket` })).toBeInTheDocument();
    }
    await sortAll(creatures);
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete.mock.calls[0]![0].summary).toMatch(
      new RegExp(`all ${Math.min(12, creatures.length)} Creatures`),
    );
    expect(
      within(screen.getByRole('list', { name: 'In the Meat-eater basket' })).getAllByRole(
        'listitem',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('returns a card from the wrong basket gently, with a teeth hint', async () => {
    const user = userEvent.setup();
    const roster = creatures.filter(
      (creature) => creature.id === 'pteranodon' || creature.id === 'triceratops',
    );
    const complete = vi.fn();
    render(<DietSorting level="easy" complete={complete} roster={roster} seed={1} />);
    await user.click(screen.getByRole('button', { name: 'Pteranodon' }));
    await user.click(
      screen.getByRole('button', { name: 'Put Pteranodon in the Plant-eater basket' }),
    );
    expect(screen.getByRole('status')).toHaveTextContent(/Look at the teeth: No teeth!/);
    expect(screen.queryByText(/wrong/i)).not.toBeInTheDocument();
    // The card is still there to sort, and its teeth picture is showing.
    expect(screen.getByRole('button', { name: 'Pteranodon' })).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /long, pointed beak with no teeth/ }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Pteranodon' }));
    await user.click(
      screen.getByRole('button', { name: 'Put Pteranodon in the Meat-eater basket' }),
    );
    expect(screen.getByRole('status')).toHaveTextContent(/Fish is meat too/);
    expect(complete).not.toHaveBeenCalled();
  });

  it('shows the teeth clue for a card on request', async () => {
    const user = userEvent.setup();
    render(<DietSorting level="easy" complete={vi.fn()} seed={2} />);
    const [first] = cardButtons();
    const toggle = screen.getByRole('button', {
      name: `Look at the teeth of ${first!.textContent}`,
    });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
  });

  it('deals 4 cards at Easy', () => {
    render(<DietSorting level="easy" complete={vi.fn()} seed={9} />);
    expect(cardButtons()).toHaveLength(4);
  });

  it('sorts a future omnivore into "Eats both"', async () => {
    const omnivore = makeCreature({ id: 'omnisaurus', name: 'Omnisaurus', diet: 'omnivore' });
    const roster = [omnivore, creatures[0]!];
    const complete = vi.fn();
    render(<DietSorting level="expert" complete={complete} roster={roster} seed={1} />);
    await sortAll(roster);
    expect(screen.getByRole('list', { name: 'In the Eats both basket' })).toHaveTextContent(
      'Omnisaurus',
    );
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('sorts a card dragged onto a basket with a pointer', () => {
    const roster = creatures.filter((creature) => creature.id === 'tyrannosaurus-rex');
    const complete = vi.fn();
    render(<DietSorting level="expert" complete={complete} roster={roster} seed={1} />);
    const bin = screen.getByRole('button', { name: 'Meat-eater basket' }).closest('section')!;
    const original = document.elementsFromPoint;
    document.elementsFromPoint = () => [bin];
    try {
      const card = screen.getByRole('button', { name: 'T. rex' });
      fireEvent.pointerDown(card, { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
      fireEvent.pointerMove(card, { clientX: 60, clientY: 200, pointerId: 1 });
      fireEvent.pointerUp(card, { clientX: 60, clientY: 200, pointerId: 1 });
    } finally {
      document.elementsFromPoint = original;
    }
    expect(complete).toHaveBeenCalledTimes(1);
  });
});
