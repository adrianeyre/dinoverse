import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../app/routes';
import { creatures, getCredit } from '../../data';
import { useSavedState } from '../../lib/storage/store';
import { makeCreature } from '../../test/fixtures';
import { useParentGate } from '../settings/parent-gate';
import { FactCard } from './FactCard';
import {
  CARD_FACT_MAX,
  COLOURING_CREDIT_ID,
  cardFactFor,
  cardStatsFor,
  chunk,
  colouringPageFor,
} from './printables';

const heroes = creatures.filter((c) => c.tags.includes('hero'));

describe('colouring pages (C4)', () => {
  it('every Hero set Creature has a credited colouring page', () => {
    expect(heroes.length).toBeGreaterThanOrEqual(10);
    const credit = getCredit(COLOURING_CREDIT_ID)!;
    expect(credit.selfMade).toBe(true);
    expect(credit.modifications).toMatch(/drawings/);
    for (const creature of heroes) {
      const file = colouringPageFor(creature);
      expect(file, creature.id).toBe(`images/colouring/${creature.id}.svg`);
      expect(credit.files).toContain(file);
    }
  });

  it('a Creature without a colouring page yet has none', () => {
    expect(colouringPageFor({ id: 'not-drawn-yet' })).toBeNull();
  });
});

describe('fact cards (C5)', () => {
  it('renders a card for every Creature from its data, at both Levels', () => {
    for (const creature of creatures) {
      for (const level of ['easy', 'expert'] as const) {
        const { unmount } = render(<FactCard creature={creature} level={level} />);
        const card = screen.getByRole('article', {
          name: `Fact card: ${creature.nickname ?? creature.name}`,
        });
        expect(within(card).getByRole('heading')).toHaveTextContent(
          creature.nickname ?? creature.name,
        );
        expect(within(card).getByRole('img')).toHaveAttribute('src', expect.stringMatching(/\w/));
        expect(within(card).getAllByRole('term')).toHaveLength(5);
        expect(card).toHaveTextContent(cardFactFor(creature, level));
        expect(creature.facts[level]).toContain(cardFactFor(creature, level));
        unmount();
      }
    }
  });

  it('switches stat labels and the fact with the Level', () => {
    const rex = creatures.find((c) => c.id === 'tyrannosaurus-rex')!;
    const { rerender } = render(<FactCard creature={rex} level="easy" />);
    expect(screen.getByText('Ate')).toBeInTheDocument();
    expect(screen.getByText('Meat')).toBeInTheDocument();
    expect(screen.getByText(/Did you know\?/)).toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveTextContent(rex.facts.easy[0]!);
    rerender(<FactCard creature={rex} level="expert" />);
    expect(screen.getByText('Diet')).toBeInTheDocument();
    expect(screen.getByText('Carnivore')).toBeInTheDocument();
    expect(screen.queryByText('Ate')).not.toBeInTheDocument();
    expect(screen.getByRole('article')).toHaveTextContent(cardFactFor(rex, 'expert'));
    expect(cardFactFor(rex, 'expert')).not.toBe(cardFactFor(rex, 'easy'));
  });

  it('works for a future Creature with only the required data', () => {
    const future = makeCreature({
      id: 'futurosaurus',
      name: 'Futurosaurus',
      diet: 'piscivore',
      thumbnail: undefined,
      facts: { easy: ['It liked fish.'], expert: ['A'.repeat(200), 'B'.repeat(180)] },
    });
    render(<FactCard creature={future} level="expert" />);
    expect(screen.getByRole('img')).toHaveAttribute('alt', future.image.alt);
    expect(screen.getByText('Piscivore')).toBeInTheDocument();
    // No fact is short enough, so the shortest is used.
    expect(cardFactFor(future, 'expert')).toBe('B'.repeat(180));
  });

  it('prefers the first fact that fits on a card', () => {
    const creature = makeCreature({
      id: 'x',
      name: 'X',
      facts: { easy: ['C'.repeat(CARD_FACT_MAX + 1), 'Short.', 'Tiny'], expert: ['E'] },
    });
    expect(cardFactFor(creature, 'easy')).toBe('Short.');
  });

  it('uses quick-fact formatting for the stats', () => {
    const steg = creatures.find((c) => c.id === 'stegosaurus')!;
    expect(cardStatsFor(steg, 'expert')).toEqual([
      { label: 'Length', value: '9 m' },
      { label: 'Weight', value: '5,000 kg' },
      { label: 'Diet', value: 'Herbivore' },
      { label: 'Period', value: 'Late Jurassic, 155–145 Mya' },
      { label: 'Top speed', value: 'About 16 km/h' },
    ]);
    expect(cardStatsFor(steg, 'easy').map((s) => s.value)).toEqual([
      '9 m',
      '5,000 kg',
      'Plants',
      'Late Jurassic',
      '16 km/h',
    ]);
  });

  it('splits cards into sheets of nine', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 9)).toEqual([]);
  });
});

describe('Printables page (C4, C5)', () => {
  const renderAt = (path: string) =>
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

  async function passGate() {
    const label = (await screen.findByLabelText(/What is \d+ × \d+\?/)) as HTMLInputElement;
    const [, a, b] = /What is (\d+) × (\d+)/.exec(label.labels![0]!.textContent!)!;
    await userEvent.type(label, String(Number(a) * Number(b)));
    await userEvent.click(screen.getByRole('button', { name: 'Unlock' }));
  }

  beforeEach(() => {
    useParentGate.getState().lock();
    useSavedState.getState().resetAll();
  });
  afterEach(() => vi.restoreAllMocks());

  it('sits behind the Parent gate', async () => {
    renderAt('/printables');
    expect(await screen.findByRole('heading', { name: 'Printables' })).toBeInTheDocument();
    expect(screen.queryByTestId('print-area')).not.toBeInTheDocument();
    await passGate();
    expect(screen.getByTestId('print-area')).toBeInTheDocument();
  });

  it('lets a grown-up choose colouring pages and print them, one per sheet', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    renderAt('/printables');
    await passGate();
    const area = screen.getByTestId('print-area');
    expect(within(area).getAllByRole('region', { name: /^Colouring page:/ })).toHaveLength(
      heroes.length,
    );
    expect(screen.getByRole('status')).toHaveTextContent(`${heroes.length} sheets of paper.`);
    expect(
      within(area).getAllByText(/Colouring pages by Dinoverse project, CC0 1\.0/),
    ).toHaveLength(heroes.length);

    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByRole('button', { name: /Print/ })).toBeDisabled();
    await userEvent.click(screen.getByRole('checkbox', { name: 'Stegosaurus' }));
    expect(
      within(area).getByRole('region', { name: 'Colouring page: Stegosaurus' }),
    ).toBeInTheDocument();
    expect(within(area).getByRole('img')).toHaveAttribute(
      'src',
      expect.stringContaining('images/colouring/stegosaurus.svg'),
    );
    expect(screen.getByRole('status')).toHaveTextContent('1 sheet of paper.');
    await userEvent.click(screen.getByRole('button', { name: /Print/ }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('prints trading-card sheets of nine in the current Level wording', async () => {
    useSavedState.getState().updateSettings({ level: 'easy' });
    renderAt('/printables');
    await passGate();
    await userEvent.click(screen.getByRole('radio', { name: /Trading-card sheet/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Choose all' }));
    const area = screen.getByTestId('print-area');
    const sheets = within(area).getAllByLabelText(/^Trading-card sheet/);
    expect(sheets).toHaveLength(Math.ceil(creatures.length / 9));
    expect(within(sheets[0]!).getAllByRole('article')).toHaveLength(Math.min(9, creatures.length));
    expect(within(area).getAllByText('Ate').length).toBe(creatures.length);
    expect(screen.getByRole('note')).toHaveTextContent('Easy Level wording');
  });

  it('prints one big fact card per sheet', async () => {
    renderAt('/printables');
    await passGate();
    await userEvent.click(screen.getByRole('radio', { name: /Big fact cards/ }));
    const area = screen.getByTestId('print-area');
    expect(within(area).getAllByRole('article')).toHaveLength(heroes.length);
    expect(within(area).getAllByText('Diet').length).toBe(heroes.length);
  });

  it('is linked from Settings', async () => {
    renderAt('/settings');
    await passGate();
    expect(screen.getByRole('link', { name: /Printables/ })).toHaveAttribute('href', '/printables');
  });
});
