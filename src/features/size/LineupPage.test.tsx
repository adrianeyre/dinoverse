import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeCreature } from '../../test/fixtures';
import { MAX_LINEUP } from './lineup';

const ids = ['allosaurus', 'brachiosaurus', 'coelophysis', 'diplodocus', 'edmontosaurus'];
const extra = Array.from({ length: 6 }, (_, i) => `zeta-${i}`);
const list = [...ids, ...extra].map((id, i) =>
  makeCreature({
    id,
    name: id[0]!.toUpperCase() + id.slice(1),
    size: { lengthM: i + 1, heightM: i / 2 + 1, weightKg: (20 - i) * 100 },
    tags: i < 4 ? ['hero'] : [],
  }),
);

vi.mock('../../data', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../data')>();
  return {
    ...actual,
    creatures: list,
    getCreature: (id?: string) => list.find((c) => c.id === id),
  };
});

async function renderLineup(search = '') {
  const { routes } = await import('../../app/routes');
  const router = createMemoryRouter(routes, { initialEntries: [`/lineup${search}`] });
  render(<RouterProvider router={router} />);
  await screen.findByRole('heading', { level: 1, name: 'Size lineup' });
  return { router, params: () => new URLSearchParams(router.state.location.search) };
}

const tray = () => screen.getByRole('region', { name: 'Your lineup' });

/** Makes `(min-width: 64rem)` match (a laptop) or not (a phone or tablet). */
function screenSize(wide: boolean) {
  const original = window.matchMedia;
  window.matchMedia = (query: string) =>
    ({
      matches: wide && query.includes('min-width: 64rem'),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }) as unknown as MediaQueryList;
  return () => {
    window.matchMedia = original;
  };
}

describe('Size lineup picker (S2)', () => {
  // A phone or tablet unless a test says otherwise: the picker is a dialog there.
  let restore: () => void;
  beforeEach(() => {
    restore = screenSize(false);
  });
  afterEach(() => restore());

  it('shows the lineup from the address with the grown-up always there', async () => {
    await renderLineup('?with=diplodocus,allosaurus');
    expect(within(tray()).getByText('Grown-up')).toBeInTheDocument();
    expect(within(tray()).getByText(`2 of ${MAX_LINEUP} Creatures`)).toBeInTheDocument();
    expect(within(tray()).getByRole('button', { name: 'Remove Allosaurus' })).toBeInTheDocument();
    expect(within(tray()).getByRole('button', { name: 'Remove Diplodocus' })).toBeInTheDocument();
    expect(screen.getByRole('table')).toHaveTextContent('Diplodocus');
  });

  it('starts with famous Creatures when the address names none', async () => {
    await renderLineup();
    expect(within(tray()).getAllByRole('button', { name: /^Remove / })).toHaveLength(4);
  });

  it('removes a Creature and moves focus to its neighbour, then to the heading', async () => {
    const user = userEvent.setup();
    const { params } = await renderLineup('?with=allosaurus,brachiosaurus');
    await user.click(within(tray()).getByRole('button', { name: 'Remove Allosaurus' }));
    expect(params().get('with')).toBe('brachiosaurus');
    expect(within(tray()).getByRole('button', { name: 'Remove Brachiosaurus' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(params().get('with')).toBe('');
    expect(within(tray()).getByRole('heading', { name: 'Your lineup' })).toHaveFocus();
    expect(screen.getByText('Pick at least one Creature to line them up.')).toBeInTheDocument();
  });

  it('clears the lineup with Clear all', async () => {
    const user = userEvent.setup();
    const { params } = await renderLineup('?with=allosaurus,brachiosaurus');
    await user.click(within(tray()).getByRole('button', { name: 'Clear all' }));
    expect(params().get('with')).toBe('');
    expect(within(tray()).getByRole('button', { name: 'Clear all' })).toBeDisabled();
  });

  it('adds Creatures from the Add Creatures dialog on a small screen', async () => {
    const user = userEvent.setup();
    const { params } = await renderLineup('?with=allosaurus');
    await user.click(screen.getByRole('button', { name: 'Add Creatures' }));
    const dialog = screen.getByRole('dialog', { name: 'Add Creatures' });
    expect(within(dialog).getByRole('button', { name: 'Close Add Creatures' })).toHaveFocus();

    await user.type(within(dialog).getByLabelText('Search by name'), 'diplo');
    expect(within(dialog).getByText('1 Creature found')).toBeInTheDocument();
    const tile = within(dialog).getByRole('button', { name: /Diplodocus/ });
    expect(tile).toHaveAttribute('aria-pressed', 'false');
    await user.click(tile);
    expect(params().get('with')).toBe('allosaurus,diplodocus');
    expect(tile).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    expect(screen.queryByText('1 Creature found')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Creatures' })).toHaveFocus();
  });

  it('filters by size', async () => {
    const user = userEvent.setup();
    await renderLineup('?with=');
    await user.click(screen.getByRole('button', { name: 'Add Creatures' }));
    const dialog = screen.getByRole('dialog', { name: 'Add Creatures' });
    expect(within(dialog).getByText(`All ${list.length} Creatures`)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Small' }));
    // Lengths 1 and 2 m are under 3 m.
    expect(within(dialog).getByText('2 Creatures found')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Show all' }));
    expect(within(dialog).getByText(`All ${list.length} Creatures`)).toBeInTheDocument();
  });

  it(`stops at ${MAX_LINEUP} and says why`, async () => {
    const user = userEvent.setup();
    const full = list.slice(0, MAX_LINEUP).map((c) => c.id);
    const { params } = await renderLineup(`?with=${full.join(',')}`);
    await user.click(screen.getByRole('button', { name: 'Add Creatures' }));
    const dialog = screen.getByRole('dialog', { name: 'Add Creatures' });
    expect(within(dialog).getByText(/Your lineup is full!/)).toBeInTheDocument();
    const left = within(dialog).getByRole('button', { name: /Zeta-5/ });
    expect(left).toHaveAttribute('aria-disabled', 'true');
    await user.click(left);
    expect(params().get('with')).toBe(full.join(','));
  });

  it('fills the lineup with a quick lineup and sorts with the segmented control', async () => {
    const user = userEvent.setup();
    const { params } = await renderLineup('?with=zeta-0');
    await user.click(screen.getByRole('button', { name: 'Famous faces' }));
    expect(params().get('with')?.split(',').sort()).toEqual(ids.slice(0, 4).sort());
    expect(screen.getByRole('button', { name: 'Famous faces' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const sort = screen.getByRole('group', { name: 'Smallest to biggest by' });
    expect(within(sort).getByRole('button', { name: 'Length' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(sort).getByRole('button', { name: 'Weight' }));
    expect(params().get('sort')).toBe('weight');
    // Heaviest last: weight falls as the fixtures get longer.
    const names = within(tray())
      .getAllByRole('button', { name: /^Remove / })
      .map((b) => b.getAttribute('aria-label'));
    expect(names[0]).toBe('Remove Diplodocus');
    expect(within(tray()).getAllByText(/kg$/)).toHaveLength(4);
  });

  it('shows the picker beside the stage on a wide screen', async () => {
    restore();
    restore = screenSize(true);
    const user = userEvent.setup();
    const { params } = await renderLineup('?with=');
    expect(screen.queryByRole('button', { name: 'Add Creatures' })).not.toBeInTheDocument();
    const picker = screen.getByRole('region', { name: 'Add Creatures' });
    await act(async () => {
      await user.click(within(picker).getByRole('button', { name: /Coelophysis/ }));
    });
    expect(params().get('with')).toBe('coelophysis');
    expect(within(tray()).getByRole('button', { name: 'Remove Coelophysis' })).toBeInTheDocument();
  });
});
