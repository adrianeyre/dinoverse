import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { badges, creatures } from '../../data';
import { useSavedState } from '../../lib/storage/store';
import { CollectionPage } from './CollectionPage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <CollectionPage />
    </MemoryRouter>,
  );

const earn = (progress: Partial<ReturnType<typeof useSavedState.getState>['progress']>) =>
  useSavedState.setState((state) => ({ progress: { ...state.progress, ...progress } }));

afterEach(() => useSavedState.getState().resetAll());

describe('CollectionPage', () => {
  it('says kindly when nothing has been earned yet', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'My Collection' })).toBeInTheDocument();
    expect(screen.getByText(/No Stickers yet/)).toBeInTheDocument();
    expect(screen.getByText(/No Badges yet/)).toBeInTheDocument();
    expect(screen.getByText(`0 of ${creatures.length} found`)).toBeInTheDocument();
  });

  it('has a Sticker slot for every Creature, shadowed until found (R1)', () => {
    earn({ stickers: [{ id: 'tyrannosaurus-rex', earned: '2026-12-14' }] });
    renderPage();
    const list = screen.getByRole('list', { name: 'Stickers' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(creatures.length);
    expect(within(list).getAllByRole('img', { name: 'A Creature still to find' })).toHaveLength(
      creatures.length - 1,
    );
    expect(screen.getByText(`1 of ${creatures.length} found`)).toBeInTheDocument();
    // Only found Stickers are links.
    expect(within(list).getAllByRole('link')).toHaveLength(1);
  });

  it('opens a Creature’s page from its earned Sticker', () => {
    earn({
      stickers: [{ id: 'tyrannosaurus-rex', earned: '2026-12-14' }],
      badges: [{ id: 'first-quiz', earned: '2026-12-14' }],
    });
    renderPage();
    expect(screen.getByRole('link', { name: 'T. rex' })).toHaveAttribute(
      'href',
      '/creatures/tyrannosaurus-rex',
    );
    expect(screen.queryByText(/No Stickers yet/)).not.toBeInTheDocument();
    expect(screen.getAllByText('Earned 14 December 2026')).toHaveLength(2);
  });

  it('shows every Badge, earned and locked, and the Rank with progress (R1b, R2)', () => {
    earn({
      badges: [
        { id: 'first-quiz', earned: '2026-12-14' },
        { id: 'first-game', earned: '2026-12-14' },
      ],
    });
    renderPage();
    const list = screen.getByRole('list', { name: 'Badges' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(badges.length);
    expect(within(list).getAllByText('Not won yet')).toHaveLength(badges.length - 2);
    expect(screen.getByText(`2 of ${badges.length} won`)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Your Rank Fossil Hunter/ })).toBeInTheDocument();
    expect(screen.getByText('Earn 3 more Badges to become a Dino Detective.')).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Progress to Dino Detective' })).toHaveValue(0);
  });

  it('shows the streak kindly and links to the Journal', () => {
    earn({ streak: { current: 1, best: 4, daysVisited: 6, lastVisit: '2026-12-14' } });
    renderPage();
    expect(screen.getByText(/A fresh streak starts today/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /My Journal/ })).toHaveAttribute('href', '/journal');
  });
});
