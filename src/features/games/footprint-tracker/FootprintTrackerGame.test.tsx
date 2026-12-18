import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { seededRandom, shortName } from '../../quiz/generate';
import { buildTrackRounds } from './tracker';
import FootprintTrackerGame from './FootprintTrackerGame';

const SEED = 9;

describe('Footprint Tracker (G7)', () => {
  it('matches each trail to its Creature, with gentle hints, then completes once', async () => {
    const user = userEvent.setup();
    const complete = vi.fn();
    const rounds = buildTrackRounds('easy', seededRandom(SEED));
    render(
      <MemoryRouter>
        <FootprintTrackerGame level="easy" complete={complete} random={seededRandom(SEED)} />
      </MemoryRouter>,
    );

    // Round 1: a trail of the same print, right first time.
    const first = rounds[0]!.creature;
    expect(screen.getByText('Trail 1 of 3')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /^A trail of footprints in the mud/ }),
    ).toHaveAccessibleName(expect.stringContaining(first.footprint.alt.slice(2)));
    await user.click(screen.getByRole('button', { name: shortName(first) }));
    expect(
      screen.getByRole('heading', { name: `Yes! It was ${shortName(first)}!` }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next trail' }));

    // Round 2: a miss gives a hint about the print; another reveals the Creature kindly.
    const second = rounds[1]!;
    const wrong = second.options.filter((option) => option.id !== second.creature.id);
    await user.click(screen.getByRole('button', { name: shortName(wrong[0]!) }));
    expect(screen.getByRole('status')).toHaveTextContent(/Not this one\. Look at the shape\./);
    expect(screen.queryByText(/wrong/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: shortName(wrong[1]!) }));
    expect(
      screen.getByRole('heading', { name: `It was ${shortName(second.creature)}! Now you know.` }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next trail' }));

    // Round 3 with the keyboard.
    screen.getByRole('button', { name: shortName(rounds[2]!.creature) }).focus();
    await user.keyboard('{Enter}');
    await user.click(screen.getByRole('button', { name: 'Finish' }));
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete).toHaveBeenCalledWith({ summary: 'You followed 3 trails!' });
  });

  it('gives more trails and a size hint with fewer options at Expert', async () => {
    const user = userEvent.setup();
    const rounds = buildTrackRounds('expert', seededRandom(SEED));
    render(
      <MemoryRouter>
        <FootprintTrackerGame level="expert" complete={() => {}} random={seededRandom(SEED)} />
      </MemoryRouter>,
    );
    expect(screen.getByText('Trail 1 of 5')).toBeInTheDocument();
    const round = rounds[0]!;
    const wrong = round.options.filter((option) => option.id !== round.creature.id);
    await user.click(screen.getByRole('button', { name: shortName(wrong[0]!) }));
    await user.click(screen.getByRole('button', { name: shortName(wrong[1]!) }));
    expect(screen.getByRole('status')).toHaveTextContent(/Here is a big clue\..*metres long/);
    // One of the untried options has been taken away.
    const list = screen.getByRole('list', { name: 'Pick a Creature' });
    expect(within(list).getAllByRole('button')).toHaveLength(4);
    const left = [wrong[2]!, wrong[3]!].filter((option) =>
      within(list).queryByRole('button', { name: shortName(option) }),
    );
    expect(left).toHaveLength(1);
  });
});
