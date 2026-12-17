import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { useSavedState } from '../../lib/storage/store';
import type { Progress } from '../../lib/storage/state';
import { JournalPage } from './JournalPage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <JournalPage />
    </MemoryRouter>,
  );

const save = (progress: Partial<Progress>) =>
  useSavedState.setState((state) => ({ progress: { ...state.progress, ...progress } }));

afterEach(() => useSavedState.getState().resetAll());

describe('JournalPage (R3)', () => {
  it('has friendly empty states and a way to design a dinosaur', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'My Journal' })).toBeInTheDocument();
    expect(screen.getByText(/not met any Creatures yet/)).toBeInTheDocument();
    expect(screen.getByText(/No quiz scores yet/)).toBeInTheDocument();
    expect(screen.getByText(/Nothing here yet/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Design a dinosaur/ })).toHaveAttribute(
      'href',
      '/create',
    );
    expect(screen.getByRole('heading', { name: /Your Rank Junior Digger/ })).toBeInTheDocument();
  });

  it('shows everything from saved state', () => {
    useSavedState.getState().updateSettings({ name: 'Sam' });
    save({
      creaturesMet: ['tyrannosaurus-rex'],
      stickers: [{ id: 'tyrannosaurus-rex', earned: '2026-12-14' }],
      badges: [
        { id: 'first-quiz', earned: '2026-12-14' },
        { id: 'first-sticker', earned: '2026-12-14' },
      ],
      quizzesCompleted: 3,
      quizBests: {
        'mini:tyrannosaurus-rex': { score: 3, total: 3, stars: 3 },
        big: { score: 6, total: 10, stars: 2 },
      },
      gamesWon: 2,
      gameWins: { 'fossil-dig': 2 },
      streak: { current: 2, best: 5, daysVisited: 8, lastVisit: '2026-12-14' },
    });
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Sam’s Journal' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Creatures met' })).getByRole('link', {
        name: 'T. rex',
      }),
    ).toHaveAttribute('href', '/creatures/tyrannosaurus-rex');
    expect(screen.getByText('Sticker found')).toBeInTheDocument();
    const badgeList = screen.getByRole('list', { name: 'Badges won' });
    expect(within(badgeList).getByText('Quiz Starter')).toBeInTheDocument();
    expect(within(badgeList).getByText('Sticker Finder')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Your Rank Fossil Hunter/ })).toBeInTheDocument();
    const bests = screen.getByRole('list', { name: 'Personal bests' });
    expect(within(bests).getByText('T. rex Mini quiz')).toBeInTheDocument();
    expect(within(bests).getByText('Big quiz')).toBeInTheDocument();
    expect(within(bests).getByRole('img', { name: '2 out of 3 stars' })).toBeInTheDocument();
    expect(screen.getByText(/Quizzes finished: 3/)).toBeInTheDocument();
    expect(
      within(screen.getByRole('list', { name: 'Games finished' })).getByText('2 times'),
    ).toBeInTheDocument();
    const glance = screen.getByRole('list', { name: 'At a glance' });
    expect(within(glance).getByText(/Days exploring/)).toHaveTextContent('8 Days exploring');
    expect(within(glance).getByText(/Best streak/)).toHaveTextContent('5 Best streak');
    expect(screen.getByText(/2 days in a row/)).toBeInTheDocument();
  });

  it('lists creations and paintings with links to open them', () => {
    save({
      creations: [
        {
          id: 'c1',
          name: 'Spiky Steve',
          head: 'h',
          body: 'b',
          tail: 't',
          colour: '#00aa00',
          pattern: 'spots',
          patternColour: '#ffffff',
          created: '2026-12-14',
          updated: '2026-12-14',
        },
      ],
      paintings: [
        { id: 'p1', creatureId: 'tyrannosaurus-rex', colours: {}, created: '2026-12-14' },
      ],
    });
    renderPage();
    const list = screen.getByRole('list', { name: 'Creations' });
    expect(within(list).getByRole('link', { name: /Spiky Steve/ })).toHaveAttribute(
      'href',
      '/create/c1',
    );
    expect(within(list).getByRole('link', { name: /My T. rex/ })).toHaveAttribute(
      'href',
      '/creatures/tyrannosaurus-rex/paint?painting=p1',
    );
    expect(screen.queryByText(/Nothing here yet/)).not.toBeInTheDocument();
  });
});
