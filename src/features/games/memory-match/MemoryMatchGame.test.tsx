import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSavedState } from '../../../lib/storage/store';
import { mockSpeech } from '../../../test/fixtures';
import { seededRandom } from '../../quiz/generate';
import { buildDeck } from './deck';
import MemoryMatchGame from './MemoryMatchGame';

const SEED = 4;
const card = (position: number) =>
  screen.getByRole('button', { name: new RegExp(`^Card ${position}[,:]`) });

describe('Memory Match (G5)', () => {
  let speech: ReturnType<typeof mockSpeech> | undefined;
  afterEach(() => {
    speech?.restore();
    speech = undefined;
    useSavedState.getState().resetAll();
  });

  it('can be played to the end with taps and the keyboard', async () => {
    speech = mockSpeech([{}]);
    const user = userEvent.setup();
    const complete = vi.fn();
    const deck = buildDeck('easy', seededRandom(SEED));
    render(
      <MemoryRouter>
        <MemoryMatchGame level="easy" complete={complete} random={seededRandom(SEED)} />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('button', { name: /face down/ })).toHaveLength(6);

    const positionsOf = (creatureId: string) =>
      deck.flatMap((item, i) => (item.creatureId === creatureId ? [i + 1] : []));
    const [a, b, c] = [...new Set(deck.map((item) => item.creatureId))];
    const [a1, a2] = positionsOf(a!);
    const [b1, b2] = positionsOf(b!);
    const [c1, c2] = positionsOf(c!);

    // A miss: no penalty, and the cards can be read aloud while face up.
    await user.click(card(a1!));
    expect(screen.getByRole('status')).toHaveTextContent(`Card ${a1}:`);
    await user.click(card(b1!));
    expect(screen.getByRole('status')).toHaveTextContent('Not a pair this time.');
    await user.click(screen.getByRole('button', { name: `Read card ${a1} aloud` }));
    expect(speech.spoken.at(-1)?.text).toBeTruthy();

    // Pairs found with taps…
    await user.click(card(a1!));
    await user.click(card(a2!));
    expect(screen.getByRole('status')).toHaveTextContent('A pair!');
    expect(card(a1!)).toHaveAccessibleName(/matched$/);
    await user.click(card(b1!));
    await user.click(card(b2!));

    // …and with the keyboard.
    card(c1!).focus();
    await user.keyboard('{Enter}');
    card(c2!).focus();
    await user.keyboard(' ');
    expect(screen.getByRole('status')).toHaveTextContent('That was the last pair!');
    expect(screen.getByText('Pairs found: 3 of 3')).toBeInTheDocument();

    const finish = screen.getByRole('button', { name: /You found them all! Finish/ });
    expect(finish).toHaveFocus();
    await user.click(finish);
    await user.click(finish);
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete).toHaveBeenCalledWith({ summary: 'You found all 3 pairs!' });
  });

  it('uses 12 cards with footprints at Expert', async () => {
    const user = userEvent.setup();
    const deck = buildDeck('expert', seededRandom(SEED));
    render(
      <MemoryRouter>
        <MemoryMatchGame level="expert" complete={() => {}} random={seededRandom(SEED)} />
      </MemoryRouter>,
    );
    expect(screen.getAllByRole('button', { name: /face down/ })).toHaveLength(12);
    const footprint = deck.findIndex((item) => item.face === 'footprint') + 1;
    await user.click(card(footprint));
    expect(card(footprint)).toHaveAccessibleName(/^Card \d+: a footprint\./);
  });

  it('never changes the layout above the board while playing (no jumping)', async () => {
    const user = userEvent.setup();
    const deck = buildDeck('easy', seededRandom(SEED));
    const { container } = render(
      <MemoryRouter>
        <MemoryMatchGame level="easy" complete={() => {}} random={seededRandom(SEED)} />
      </MemoryRouter>,
    );
    const board = screen.getByRole('list', { name: 'Cards' });
    const before = [...container.firstElementChild!.children];
    // The live region is always there, out of the layout, before anything is said.
    const status = screen.getByRole('status');
    expect(status).toHaveClass('visually-hidden');
    expect(status).toBeEmptyDOMElement();

    const other = deck.findIndex((item) => item.creatureId !== deck[0]!.creatureId) + 1;
    await user.click(card(1));
    await user.click(card(other));
    // Same elements in the same order: nothing appeared above or below the board.
    expect([...container.firstElementChild!.children]).toEqual(before);
    expect(screen.getByRole('status')).toBe(status);
    expect(status).toHaveTextContent('Not a pair this time.');
    // Both faces stay in the card, so turning it over only rotates it.
    const faces = card(1).querySelectorAll('[aria-hidden="true"] > span');
    expect(faces).toHaveLength(2);
    expect(board.querySelectorAll(':scope > li')).toHaveLength(6);
  });

  it('moves focus to Finish without scrolling the page', async () => {
    const user = userEvent.setup();
    const deck = buildDeck('easy', seededRandom(SEED));
    render(
      <MemoryRouter>
        <MemoryMatchGame level="easy" complete={() => {}} random={seededRandom(SEED)} />
      </MemoryRouter>,
    );
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    for (const id of new Set(deck.map((item) => item.creatureId))) {
      for (const [i, item] of deck.entries())
        if (item.creatureId === id) await user.click(card(i + 1));
    }
    const finish = screen.getByRole('button', { name: /You found them all! Finish/ });
    expect(finish).toHaveFocus();
    expect(focus.mock.contexts.at(-1)).toBe(finish);
    expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
    focus.mockRestore();
  });
});
