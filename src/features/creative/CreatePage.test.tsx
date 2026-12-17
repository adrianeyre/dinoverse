import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import type { Creation } from '../../lib/storage/state';
import { useSavedState } from '../../lib/storage/store';
import { CreatePage } from './CreatePage';

const saved: Creation = {
  id: 'creation-1',
  name: 'Rexy',
  head: 'horned',
  body: 'four-legs',
  tail: 'club',
  colour: '#3a6fd1',
  pattern: 'stripes',
  patternColour: '#f4cf3a',
  created: '2026-12-01',
  updated: '2026-12-01',
};

const renderAt = (path: string) => {
  const router = createMemoryRouter(
    [
      { path: '/create', element: <CreatePage /> },
      { path: '/create/:id', element: <CreatePage /> },
      { path: '/journal', element: <h1>Journal</h1> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
};

const creations = () => useSavedState.getState().progress.creations;
const group = (name: string) => screen.getByRole('group', { name });

afterEach(() => useSavedState.getState().resetAll());

describe('Design a dinosaur (C1, C3)', () => {
  it('mixes parts, colours and a pattern, names it and saves it to the Journal', async () => {
    const user = userEvent.setup();
    const router = renderAt('/create');
    expect(screen.getByRole('heading', { level: 1, name: 'Design a dinosaur' })).toBeVisible();

    await user.click(within(group('Head')).getByRole('button', { name: /Horned head/ }));
    await user.click(within(group('Body')).getByRole('button', { name: /Plated back/ }));
    await user.click(within(group('Tail')).getByRole('button', { name: /Spiky tail/ }));
    await user.click(within(group('Colour')).getByRole('button', { name: 'Purple' }));
    await user.click(within(group('Pattern')).getByRole('button', { name: /Stripes/ }));
    await user.click(within(group('Pattern colour')).getByRole('button', { name: 'Pink' }));
    expect(within(group('Head')).getByRole('button', { name: /Horned head/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    // The name follows the parts until the child types one.
    const name = screen.getByRole('textbox', { name: 'Name' });
    expect(name).toHaveValue('Stripy Pointasaurus');
    await user.clear(name);
    await user.type(name, 'Spike');

    await user.click(screen.getByRole('button', { name: /Save to my Journal/ }));
    expect(creations()).toHaveLength(1);
    expect(creations()[0]).toMatchObject({
      name: 'Spike',
      head: 'horned',
      body: 'plated',
      tail: 'spiky',
      colour: '#8a5cc7',
      pattern: 'stripes',
      patternColour: '#ec8fbf',
    });
    expect(router.state.location.pathname).toBe(`/create/${creations()[0]!.id}`);
    expect(await screen.findByRole('status')).toHaveTextContent('Saved to your Journal!');
    expect(screen.getByRole('heading', { level: 1, name: 'Change Spike' })).toBeVisible();
  });

  it('uses the suggested name when the name is left empty and limits names to 40 letters', async () => {
    const user = userEvent.setup();
    renderAt('/create');
    const name = screen.getByRole('textbox', { name: 'Name' });
    expect(name).toHaveAttribute('maxLength', '40');
    await user.clear(name);
    await user.click(screen.getByRole('button', { name: /Save to my Journal/ }));
    expect(creations()[0]!.name).toBe('Spotty Chompasaurus');
  });

  it('offers new name ideas', async () => {
    const user = userEvent.setup();
    renderAt('/create');
    await user.click(screen.getByRole('button', { name: /New name idea/ }));
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Mighty Roarasaurus');
  });

  it('reopens a saved creation to edit it', async () => {
    useSavedState.setState((state) => ({ progress: { ...state.progress, creations: [saved] } }));
    const user = userEvent.setup();
    renderAt('/create/creation-1');
    expect(screen.getByRole('heading', { level: 1, name: 'Change Rexy' })).toBeVisible();
    expect(within(group('Tail')).getByRole('button', { name: /Club tail/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await user.click(within(group('Tail')).getByRole('button', { name: /Long tail/ }));
    // A chosen name is kept when parts change.
    expect(screen.getByRole('textbox', { name: 'Name' })).toHaveValue('Rexy');
    await user.click(screen.getByRole('button', { name: /Save to my Journal/ }));
    expect(creations()).toEqual([expect.objectContaining({ id: 'creation-1', tail: 'long' })]);
    expect(screen.getByRole('status')).toHaveTextContent('Saved to your Journal!');
  });

  it('deletes a creation only after the child confirms', async () => {
    useSavedState.setState((state) => ({ progress: { ...state.progress, creations: [saved] } }));
    const user = userEvent.setup();
    const router = renderAt('/create/creation-1');
    await user.click(screen.getByRole('button', { name: /Delete/ }));
    const confirm = screen.getByRole('alertdialog', { name: /Delete Rexy\?/ });
    await user.click(within(confirm).getByRole('button', { name: 'No, keep it' }));
    expect(creations()).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: /Delete/ }));
    await user.click(screen.getByRole('button', { name: 'Yes, delete it' }));
    expect(creations()).toHaveLength(0);
    expect(router.state.location.pathname).toBe('/journal');
  });

  it('says kindly when a creation cannot be found', () => {
    renderAt('/create/nope');
    expect(screen.getByRole('heading', { name: "We can't find that dinosaur" })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Design a dinosaur' })).toHaveAttribute(
      'href',
      '/create',
    );
  });

  it('shows the Expert hint for each part only at the Expert Level', () => {
    useSavedState.setState((state) => ({ settings: { ...state.settings, level: 'easy' } }));
    renderAt('/create');
    expect(screen.queryByText('Like Triceratops')).not.toBeInTheDocument();
  });

  it('shows which real Creature each part is like at the Expert Level', () => {
    renderAt('/create');
    expect(screen.getAllByText('Like Triceratops').length).toBeGreaterThan(0);
  });
});
