import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { lazy } from 'react';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../app/routes';
import { useSavedState } from '../../lib/storage/store';
import { mockSpeech } from '../../test/fixtures';
import { GameShell } from './GameShell';
import { GAMES } from './registry';
import { formatTime } from './time';
import type { GameInfo, GameProps } from './types';

function FakeGame({ level, complete }: GameProps) {
  return (
    <div>
      <p>Playing at {level}</p>
      <button type="button" onClick={() => complete({ summary: 'You found 4 bones!' })}>
        Finish the game
      </button>
      <button type="button" onClick={() => complete()}>
        Finish twice
      </button>
    </div>
  );
}

const fakeGame: GameInfo = {
  id: 'fake-game',
  name: 'Fake Game',
  tagline: 'For tests.',
  intro: 'Press the button to win.',
  picture: '🧪',
  priority: 'P0',
  Component: lazy(async () => ({ default: FakeGame })),
};

const renderShell = () =>
  render(
    <MemoryRouter>
      <GameShell game={fakeGame} />
    </MemoryRouter>,
  );

describe('Games hub (§11.1)', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it('lists every game as a big picture card that links to it', () => {
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/games'] })} />);
    expect(screen.getByRole('heading', { level: 1, name: 'Games' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Games' });
    const links = within(list).getAllByRole('link');
    expect(links).toHaveLength(GAMES.length);
    for (const game of GAMES) {
      expect(within(list).getByRole('link', { name: new RegExp(game.name) })).toHaveAttribute(
        'href',
        `/games/${game.id}`,
      );
    }
  });

  it('is linked from the main navigation', () => {
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/'] })} />);
    const nav = screen.getByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Games' })).toHaveAttribute('href', '/games');
  });

  it('shows how often each game has been finished', () => {
    useSavedState.getState().recordGame({ gameId: 'memory-match' });
    useSavedState.getState().recordGame({ gameId: 'memory-match' });
    render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/games'] })} />);
    expect(screen.getByRole('link', { name: /Memory Match.*Finished 2 times/ })).toBeVisible();
  });

  it('opens each game inside the shared shell, and is kind about unknown games', () => {
    const { unmount } = render(
      <RouterProvider
        router={createMemoryRouter(routes, { initialEntries: ['/games/fossil-dig'] })}
      />,
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Fossil Dig' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Start/ })).toBeInTheDocument();
    unmount();
    render(
      <RouterProvider router={createMemoryRouter(routes, { initialEntries: ['/games/nope'] })} />,
    );
    expect(screen.getByRole('heading', { name: /can't find that game/ })).toBeInTheDocument();
  });
});

describe('Game shell (§8.6 All games)', () => {
  let speech: ReturnType<typeof mockSpeech> | undefined;
  afterEach(() => {
    speech?.restore();
    speech = undefined;
    vi.useRealTimers();
    useSavedState.getState().resetAll();
  });

  it('has a read-aloud intro before the game starts', async () => {
    speech = mockSpeech([{}]);
    renderShell();
    expect(screen.getByRole('heading', { level: 1, name: 'Fake Game' })).toBeInTheDocument();
    expect(screen.getByText('Press the button to win.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Read how to play/ }));
    expect(speech.spoken.at(-1)?.text).toBe('Fake Game. Press the button to win.');
  });

  it('pauses, resumes and quits', async () => {
    renderShell();
    await userEvent.click(screen.getByRole('button', { name: /Start/ }));
    expect(await screen.findByText('Playing at expert')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Pause/ }));
    const dialog = screen.getByRole('dialog', { name: /Paused/ });
    expect(screen.queryByText('Playing at expert')).not.toBeVisible();
    expect(within(dialog).getByRole('link', { name: 'Quit to Games' })).toHaveAttribute(
      'href',
      '/games',
    );
    expect(within(dialog).getByRole('button', { name: 'Keep playing' })).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Playing at expert')).toBeVisible();
  });

  it('celebrates, records the win once and awards a game Badge', async () => {
    renderShell();
    await userEvent.click(screen.getByRole('button', { name: /Start/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Finish the game' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Hooray, you did it!' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/You finished Fake Game! You found 4 bones!/)).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'New rewards' })).toHaveTextContent(
      'New Badge: Game Starter!',
    );
    expect(useSavedState.getState().progress.gamesWon).toBe(1);
    expect(useSavedState.getState().progress.gameWins).toEqual({ 'fake-game': 1 });

    // Play again starts a fresh round; finishing it counts again.
    await userEvent.click(screen.getByRole('button', { name: 'Play again' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Finish twice' }));
    expect(useSavedState.getState().progress.gameWins).toEqual({ 'fake-game': 2 });
  });

  it('celebrates reaching a new Rank when a game Badge tips the count (R2)', async () => {
    useSavedState.setState((state) => ({
      progress: { ...state.progress, badges: [{ id: 'first-quiz', earned: '2026-12-01' }] },
    }));
    renderShell();
    await userEvent.click(screen.getByRole('button', { name: /Start/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Finish the game' }));
    expect(screen.getByRole('status', { name: 'New rewards' })).toHaveTextContent(
      'Hooray! You are now a Fossil Hunter!',
    );
  });

  it('has no timer at Easy Level', () => {
    useSavedState.getState().updateSettings({ level: 'easy' });
    renderShell();
    expect(screen.queryByRole('checkbox', { name: /timer/ })).not.toBeInTheDocument();
  });

  it('offers a gentle Expert timer that counts up, pauses and never ends the game', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderShell();
    await user.click(screen.getByRole('checkbox', { name: /Show a timer/ }));
    await user.click(screen.getByRole('button', { name: /Start/ }));
    await screen.findByText('Playing at expert');
    act(() => vi.advanceTimersByTime(65_000));
    expect(screen.getByLabelText(/Time so far: 1:0\d/)).toBeInTheDocument();
    // Ten minutes later the game is still going: the timer never ends it.
    act(() => vi.advanceTimersByTime(600_000));
    expect(screen.getByRole('button', { name: 'Finish the game' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Finish the game' }));
    expect(screen.getByText(/Your time was \d+:\d\d\./)).toBeInTheDocument();
  });
});

describe('formatTime', () => {
  it('formats minutes and seconds', () => {
    expect(formatTime(0)).toBe('0:00');
    expect(formatTime(83)).toBe('1:23');
    expect(formatTime(600.9)).toBe('10:00');
  });
});
