import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeCreature } from '../../test/fixtures';
import { useSavedState } from '../../lib/storage/store';
import { emptyFilters, filterCreatures, filtersFromParams, filtersToParams } from './filters';

const rex = makeCreature({
  id: 'tyrannosaurus-rex',
  name: 'Tyrannosaurus rex',
  nickname: 'T. rex',
});
const ptero = makeCreature({
  id: 'pteranodon',
  name: 'Pteranodon',
  group: 'pterosaur',
  diet: 'piscivore',
  size: { lengthM: 1.8, heightM: 1.8, weightKg: 25 },
});
const stego = makeCreature({
  id: 'stegosaurus',
  name: 'Stegosaurus',
  diet: 'herbivore',
  period: 'Late Jurassic',
  mya: { from: 155, to: 150 },
  size: { lengthM: 9, heightM: 4, weightKg: 5000 },
});

// Stands in for the JSON folder: these Creatures exist only as data, with no code changes.
vi.mock('../../data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data')>();
  const list = [ptero, stego, rex];
  return {
    ...actual,
    creatures: list,
    getCreature: (id?: string) => list.find((c) => c.id === id),
  };
});

const renderBrowse = (path = '/browse') =>
  import('../../app/routes').then(({ routes }) =>
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />),
  );

describe('filters (F5, F6)', () => {
  const all = [rex, ptero, stego];

  it('searches name and nickname as you type', () => {
    expect(filterCreatures(all, { ...emptyFilters, query: 'rex' }).map((c) => c.id)).toEqual([
      'tyrannosaurus-rex',
    ]);
    expect(filterCreatures(all, { ...emptyFilters, query: 'T. REX' })).toHaveLength(1);
    expect(filterCreatures(all, { ...emptyFilters, query: 'saur' })).toHaveLength(2);
  });

  it('combines filters: any choice within one, all across them', () => {
    const f = (changes: Partial<typeof emptyFilters>) =>
      filterCreatures(all, { ...emptyFilters, ...changes }).map((c) => c.id);
    expect(f({ diets: ['herbivore', 'piscivore'] })).toEqual(['pteranodon', 'stegosaurus']);
    expect(f({ diets: ['herbivore', 'piscivore'], habitats: ['flying'] })).toEqual(['pteranodon']);
    expect(f({ eras: ['Jurassic'] })).toEqual(['stegosaurus']);
    expect(f({ sizes: ['large'], eras: ['Cretaceous'] })).toEqual(['tyrannosaurus-rex']);
    expect(f({ habitats: ['swimming'] })).toEqual([]);
  });

  it('filters to Favourites', () => {
    expect(
      filterCreatures(all, { ...emptyFilters, favouritesOnly: true }, ['stegosaurus']).map(
        (c) => c.id,
      ),
    ).toEqual(['stegosaurus']);
  });

  it('round-trips through the URL', () => {
    const filters = {
      ...emptyFilters,
      query: 'rex',
      diets: ['carnivore' as const],
      favouritesOnly: true,
    };
    expect(filtersFromParams(filtersToParams(filters))).toEqual(filters);
  });
});

describe('Browse page (§11.1)', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it('shows a card for every Creature entry, each linking to its page', async () => {
    await renderBrowse();
    const list = screen.getByRole('list', { name: 'Creatures' });
    expect(list.querySelectorAll(':scope > li')).toHaveLength(3);
    expect(screen.getByRole('link', { name: /Pteranodon/ })).toHaveAttribute(
      'href',
      '/creatures/pteranodon',
    );
    expect(screen.getByRole('link', { name: /Pteranodon/ })).toHaveTextContent('Pterosaur');
  });

  it('filters with big toggles, clears them, and is friendly when nothing matches', async () => {
    await renderBrowse();
    await userEvent.type(screen.getByLabelText(/Search by name/), 'rex');
    expect(screen.getByRole('status')).toHaveTextContent('Found 1 of 3');
    await userEvent.click(screen.getByRole('button', { name: /Flying/ }));
    expect(screen.getByRole('heading', { name: 'No Creatures match that' })).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]!);
    expect(screen.getByRole('status')).toHaveTextContent('Showing all 3');
    expect(screen.getByLabelText(/Search by name/)).toHaveValue('');
  });

  it('hearts a card into Favourites and filters to them', async () => {
    await renderBrowse();
    await userEvent.click(screen.getByRole('button', { name: 'Add Stegosaurus to Favourites' }));
    expect(useSavedState.getState().progress.favourites).toEqual(['stegosaurus']);
    await userEvent.click(screen.getByRole('button', { name: 'Favourites' }));
    expect(screen.getByRole('status')).toHaveTextContent('Found 1 of 3');
    expect(screen.getByRole('link', { name: /Stegosaurus/ })).toBeInTheDocument();
  });

  it('shows the heart on the Creature page too', async () => {
    await renderBrowse('/creatures/stegosaurus');
    await userEvent.click(screen.getByRole('button', { name: /Add to Favourites/ }));
    expect(useSavedState.getState().progress.favourites).toEqual(['stegosaurus']);
  });
});
