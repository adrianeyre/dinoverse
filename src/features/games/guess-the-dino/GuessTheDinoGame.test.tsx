import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../../app/routes';
import { useSavedState } from '../../../lib/storage/store';
import { seededRandom, shortName } from '../../quiz/generate';
import { buildRounds } from './clues';
import GuessTheDinoGame from './GuessTheDinoGame';

const SEED = 11;

describe('Guess the Dino (G3)', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it('gives the Creature’s call as a clue, with its description and Honesty label (A1)', async () => {
    const user = userEvent.setup();
    const rounds = buildRounds('easy', seededRandom(SEED));
    render(
      <MemoryRouter>
        <GuessTheDinoGame level="easy" complete={vi.fn()} random={seededRandom(SEED)} />
      </MemoryRouter>,
    );
    const { creature, options } = rounds[0]!;
    const wrong = options.find((option) => option.id !== creature.id)!;
    await user.click(screen.getByRole('button', { name: shortName(wrong) }));
    expect(screen.getByRole('button', { name: 'Listen' })).toBeInTheDocument();
    expect(screen.getByText(creature.sounds!.call!.description)).toBeInTheDocument();
    expect(screen.getByText('Scientists are not sure what it sounded like.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^How do scientists know\?/ })).toHaveAttribute(
      'href',
      '/about-science#sound',
    );
  });

  it('reveals each Creature after a guess, with easier clues after each miss', async () => {
    const user = userEvent.setup();
    const complete = vi.fn();
    const rounds = buildRounds('easy', seededRandom(SEED));
    render(
      <MemoryRouter>
        <GuessTheDinoGame level="easy" complete={complete} random={seededRandom(SEED)} />
      </MemoryRouter>,
    );

    // Round 1: right first time.
    expect(screen.getByText('Creature 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Who is this?' })).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: 'A black shadow of a Creature, seen from the side.' }),
    ).toBeInTheDocument();
    const first = rounds[0]!.creature;
    await user.click(screen.getByRole('button', { name: shortName(first) }));
    expect(
      screen.getByRole('heading', { name: `Yes! It was ${shortName(first)}!` }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: `Visit ${shortName(first)}’s page` })).toHaveAttribute(
      'href',
      `/creatures/${first.id}`,
    );
    await user.click(screen.getByRole('button', { name: 'Next Creature' }));

    // Round 2 starts with the footprint. Every miss adds a clue, then the Creature is revealed.
    const second = rounds[1]!;
    expect(screen.getByRole('img', { name: second.creature.footprint!.alt })).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: /black shadow/ })).not.toBeInTheDocument();
    const wrong = second.options.filter((option) => option.id !== second.creature.id);
    await user.click(screen.getByRole('button', { name: shortName(wrong[0]!) }));
    expect(screen.getByRole('status')).toHaveTextContent('Not this one. Here is clue 2!');
    expect(screen.getByRole('img', { name: /black shadow/ })).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: `${shortName(wrong[0]!)} (not this one)` }),
    ).toHaveAttribute('aria-disabled', 'true');
    await user.click(screen.getByRole('button', { name: shortName(wrong[1]!) }));
    expect(screen.getByText(/metres long/)).toBeInTheDocument();
    expect(screen.queryByText(/wrong/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: shortName(wrong[2]!) }));
    expect(
      screen.getByRole('heading', { name: `It was ${shortName(second.creature)}! Now you know.` }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next Creature' }));

    // Round 3 with the keyboard only.
    const third = shortName(rounds[2]!.creature);
    for (let i = 0; i < 10 && document.activeElement?.getAttribute('aria-label') !== third; i++) {
      await user.tab();
    }
    expect(document.activeElement).toHaveAccessibleName(third);
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Finish' }));
    await user.click(screen.getByRole('button', { name: 'Finish' }));
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete).toHaveBeenCalledWith({ summary: 'You met 3 Creatures and guessed 2!' });
  });

  it('plays 5 rounds with name-only options at Expert', () => {
    render(
      <MemoryRouter>
        <GuessTheDinoGame level="expert" complete={() => {}} random={seededRandom(SEED)} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Creature 1 of 5')).toBeInTheDocument();
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(6);
    expect(
      screen.getByRole('heading', { name: 'Which Creature is this? Use the clues.' }),
    ).toBeInTheDocument();
  });

  it('ends in the shell’s celebration', async () => {
    const user = userEvent.setup();
    useSavedState.getState().updateSettings({ level: 'easy' });
    render(
      <RouterProvider
        router={createMemoryRouter(routes, { initialEntries: ['/games/guess-the-dino'] })}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Start/ }));
    await screen.findByText('Creature 1 of 3');
    // Keep picking the first option not yet tried until each Creature is revealed.
    for (let guard = 0; guard < 40; guard++) {
      const next = screen.queryByRole('button', { name: /^(Next Creature|Finish)$/ });
      if (next) {
        await user.click(next);
        if (screen.queryByRole('heading', { name: 'Hooray, you did it!' })) break;
        continue;
      }
      const options = screen
        .getByRole('list', { name: 'Pick a Creature' })
        .querySelectorAll('button[aria-disabled="false"]');
      await user.click(options[0] as HTMLElement);
    }
    expect(screen.getByRole('heading', { name: 'Hooray, you did it!' })).toBeInTheDocument();
    expect(useSavedState.getState().progress.gameWins['guess-the-dino']).toBe(1);
  });
});
