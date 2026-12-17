import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCreature } from '../../../data';
import { useSavedState } from '../../../lib/storage/store';
import { makeCreature } from '../../../test/fixtures';
import { TopTrumps } from './TopTrumpsGame';

describe('Dino Top Trumps game (G8)', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it('plays 3 Easy rounds by picking stats, then completes once', async () => {
    const user = userEvent.setup();
    const complete = vi.fn();
    render(<TopTrumps level="easy" complete={complete} seed={5} />);
    for (let round = 1; round <= 3; round++) {
      expect(screen.getByText(`Round ${round} of 3`, { exact: false })).toBeInTheDocument();
      expect(screen.getByText(/It is hidden until you pick a stat/)).toBeInTheDocument();
      // Estimated stats are marked, and "≈" is read as "about".
      expect(
        screen.getByRole('button', { name: /^Pick Speed: about .* km\/h, an estimate$/ }),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Pick Length: [\d.]+ m$/ })).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: /^Pick Weight/ }));
      const result = screen.getByRole('status');
      expect(result).toHaveTextContent(/You win this round!|Good try!|It's a draw!/);
      expect(result).not.toHaveTextContent(/lose|wrong/i);
      // The computer's card is shown once a stat is picked.
      expect(screen.getByRole('article', { name: /^The computer's card/ })).toBeInTheDocument();
      await user.click(
        screen.getByRole('button', { name: round === 3 ? 'See who won' : 'Next round' }),
      );
    }
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete.mock.calls[0]![0].summary).toMatch(/Good game!|Great picking!/);
  });

  it('plays 5 rounds at Expert with the keyboard', async () => {
    const user = userEvent.setup();
    const complete = vi.fn();
    render(<TopTrumps level="expert" complete={complete} seed={11} />);
    for (let round = 1; round <= 5; round++) {
      screen.getByRole('button', { name: /^Pick Bite force/ }).focus();
      await user.keyboard('{Enter}');
      screen.getByRole('button', { name: round === 5 ? 'See who won' : 'Next round' }).focus();
      await user.keyboard('{Enter}');
    }
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('says clearly when a round is a draw', async () => {
    const user = userEvent.setup();
    const rex = getCreature('tyrannosaurus-rex')!;
    const twin = makeCreature({ id: 'rex-twin', name: 'Rex Twin' });
    render(<TopTrumps level="easy" complete={vi.fn()} roster={[rex, twin]} seed={1} />);
    await user.click(screen.getByRole('button', { name: /^Pick Length/ }));
    expect(screen.getByRole('status')).toHaveTextContent("It's a draw!");
    expect(screen.getByText(/You 0 · Computer 0/)).toBeInTheDocument();
  });

  it('explains estimates on request', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <TopTrumps level="expert" complete={vi.fn()} seed={2} />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole('button', { name: 'What do the stats mean?' }));
    const why = screen.getByText(/Nobody can weigh a fossil/).closest('dl')!;
    expect(within(why).getByText(/kilometres per hour/)).toBeInTheDocument();
    // The estimates are Honesty labels, so they link to "About the science" (P5).
    expect(screen.getByRole('link', { name: /How do scientists know/ })).toHaveAttribute(
      'href',
      '/about-science#how',
    );
  });
});
