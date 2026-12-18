import { render, screen } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { useSavedState } from '../lib/storage/store';
import { routes } from './routes';

const renderAt = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

describe('routes', () => {
  it('shows the Dinoverse landing page at Home', () => {
    renderAt('/');
    expect(
      screen.getByRole('heading', { level: 1, name: /Welcome to Dinoverse/ }),
    ).toBeInTheDocument();
    // T. rex may also be today's Dino of the Day, so there can be more than one link to it.
    const rexLinks = screen.getAllByRole('link', { name: /T\. rex/ });
    for (const link of rexLinks) {
      expect(link).toHaveAttribute('href', '/creatures/tyrannosaurus-rex');
    }
  });

  it('counts today’s visit for the daily streak when the app opens (R4)', () => {
    useSavedState.getState().resetAll();
    renderAt('/');
    const { streak } = useSavedState.getState().progress;
    expect(streak).toMatchObject({ current: 1, best: 1, daysVisited: 1 });
    expect(screen.getByText(/Day 1 of your streak/)).toBeInTheDocument();
  });

  it('opens the Journal', async () => {
    renderAt('/journal');
    expect(await screen.findByRole('heading', { level: 1, name: /Journal/ })).toBeInTheDocument();
  });

  it('has placeholder routes for a Creature, Settings and Credits', () => {
    renderAt('/creatures/tyrannosaurus-rex');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Tyrannosaurus rex' }),
    ).toBeInTheDocument();
    renderAt('/settings');
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
    renderAt('/credits');
    expect(screen.getByRole('heading', { level: 1, name: 'Credits' })).toBeInTheDocument();
  });

  it('shows a friendly message for unknown Creatures and pages', () => {
    renderAt('/creatures/unicorn');
    expect(screen.getByRole('heading', { name: /can't find that Creature/ })).toBeInTheDocument();
    renderAt('/nowhere');
    expect(screen.getByRole('heading', { name: /trail goes nowhere/ })).toBeInTheDocument();
  });

  it('greets the child by name when one is set, without committing it anywhere', async () => {
    const { useSavedState } = await import('../lib/storage/store');
    useSavedState.getState().updateSettings({ name: 'Sam' });
    renderAt('/');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Welcome, Explorer Sam!' }),
    ).toBeInTheDocument();
    useSavedState.getState().resetAll();
  });
});
