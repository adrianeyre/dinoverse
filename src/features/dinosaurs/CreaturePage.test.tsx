import { render, screen, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makeCreature } from '../../test/fixtures';
import { useSavedState } from '../../lib/storage/store';

const rex = makeCreature({
  id: 'tyrannosaurus-rex',
  name: 'Tyrannosaurus rex',
  nickname: 'T. rex',
  tags: ['theropod'],
});
const trike = makeCreature({
  id: 'triceratops',
  name: 'Triceratops',
  diet: 'herbivore',
  paint: undefined,
});
const raptor = makeCreature({
  id: 'velociraptor',
  name: 'Velociraptor',
  mya: { from: 75, to: 71 },
  regions: ['Asia'],
  tags: ['theropod'],
});
const ptero = makeCreature({
  id: 'pteranodon',
  name: 'Pteranodon',
  group: 'pterosaur',
  mya: { from: 86, to: 84 },
});

vi.mock('../../data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data')>();
  const list = [ptero, trike, rex, raptor];
  return {
    ...actual,
    creatures: list,
    getCreature: (id?: string) => list.find((c) => c.id === id),
  };
});

const renderAt = (path: string) =>
  import('../../app/routes').then(({ routes }) =>
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />),
  );

describe('Creature profile (F1, F4)', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it('offers "Colour it in" only for Creatures that support paint mode (C2)', async () => {
    const first = await renderAt('/creatures/tyrannosaurus-rex');
    expect(screen.getByRole('link', { name: /Colour it in/ })).toHaveAttribute(
      'href',
      '/creatures/tyrannosaurus-rex/paint',
    );
    first.unmount();
    await renderAt('/creatures/triceratops');
    expect(screen.queryByRole('link', { name: /Colour it in/ })).not.toBeInTheDocument();
  });

  it('renders the profile from JSON', async () => {
    await renderAt('/creatures/tyrannosaurus-rex');
    expect(
      screen.getByRole('heading', { level: 1, name: /Tyrannosaurus rex/ }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Nickname: T\. rex/)).toBeInTheDocument();
    expect(screen.getByText('ty-RAN-oh-SAW-rus REX')).toBeInTheDocument();
    expect(screen.getByText(/Tyrant lizard king/)).toBeInTheDocument();
    const quick = screen.getByRole('heading', { name: 'Quick facts' }).parentElement!;
    for (const label of [
      'Diet',
      'Period',
      'Length',
      'Height',
      'Weight',
      'Speed (estimated)',
      'Where it lived',
    ]) {
      expect(within(quick).getByText(label)).toBeInTheDocument();
    }
    expect(within(quick).getByText('12.3 m')).toBeInTheDocument();
    // Without WebGL (as in jsdom) the picture is shown and credited instead of the model.
    expect(screen.getByTestId('model-credit')).toHaveTextContent('Picture by Dinoverse project');
  });

  it('shows 3–5 facts at the current Level and switches straight away', async () => {
    await renderAt('/creatures/tyrannosaurus-rex');
    const facts = () =>
      within(screen.getByRole('heading', { name: 'Did you know?' }).closest('section')!)
        .getAllByRole('listitem')
        .map((li) => li.textContent);
    expect(facts().length).toBeGreaterThanOrEqual(3);
    expect(facts().length).toBeLessThanOrEqual(5);
    expect(facts()[0]).toMatch(/strongest bites/);
    act(() => useSavedState.getState().updateSettings({ level: 'easy' }));
    expect(facts()[0]).toMatch(/as long as a bus/);
  });

  it('shows Honesty labels from the confidence fields', async () => {
    await renderAt('/creatures/tyrannosaurus-rex');
    expect(screen.getByText(/artist’s best guess/)).toBeInTheDocument();
    expect(screen.getAllByText('Scientists think…').length).toBeGreaterThan(0);
  });

  it('labels a non-dinosaur with what it is', async () => {
    await renderAt('/creatures/pteranodon');
    expect(screen.getByText(/A pterosaur: a flying reptile/)).toBeInTheDocument();
    expect(screen.getByText(/was not a dinosaur/)).toBeInTheDocument();
  });

  it('shows neighbours (same time and place) and similar Creatures, from data only', async () => {
    await renderAt('/creatures/tyrannosaurus-rex');
    const neighbours = screen.getByRole('list', { name: 'Neighbours' });
    expect(within(neighbours).getByRole('link', { name: /Triceratops/ })).toHaveAttribute(
      'href',
      '/creatures/triceratops',
    );
    expect(within(neighbours).queryByText(/Velociraptor|Pteranodon/)).not.toBeInTheDocument();
    const similar = screen.getByRole('list', { name: 'Similar Creatures' });
    expect(within(similar).getByRole('link', { name: /Velociraptor/ })).toBeInTheDocument();
  });

  it('has a Read-aloud button for every fact and card', async () => {
    await renderAt('/creatures/tyrannosaurus-rex');
    expect(screen.getByRole('button', { name: 'Read fact 1 aloud' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Read aloud: Diet' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Read aloud: Colour' })).toBeInTheDocument();
  });

  it('shows a friendly not-found page with a link home', async () => {
    await renderAt('/creatures/unicorn');
    expect(screen.getByRole('heading', { name: /can't find that Creature/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /home page/ })).toHaveAttribute('href', '/');
  });
});
