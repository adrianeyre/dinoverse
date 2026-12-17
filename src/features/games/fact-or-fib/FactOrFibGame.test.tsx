import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { statements } from '../../../data';
import type { Level } from '../../../lib/storage/state';
import { useSavedState } from '../../../lib/storage/store';
import { FactOrFib } from './FactOrFibGame';

/** The statement on the card now showing. */
function current(level: Level) {
  const statement = statements.find((s) => screen.queryByText(s[level].text));
  if (!statement) throw new Error('No statement on screen');
  return statement;
}

describe('Fact or Fib? game (G6)', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it('plays 8 Expert statements with buttons, arrow keys and swipes, then completes once', async () => {
    const user = userEvent.setup();
    const complete = vi.fn();
    render(<FactOrFib level="expert" complete={complete} seed={7} />);
    for (let i = 1; i <= 8; i++) {
      expect(screen.getByText(`Statement ${i} of 8`, { exact: false })).toBeInTheDocument();
      const statement = current('expert');
      if (i % 3 === 0) {
        await user.keyboard(statement.fact ? '{ArrowRight}' : '{ArrowLeft}');
      } else if (i % 3 === 1) {
        await user.click(screen.getByRole('button', { name: statement.fact ? 'Fact' : 'Fib' }));
      } else {
        const card = screen.getByText(statement.expert.text).parentElement!;
        const end = statement.fact ? 200 : -200;
        fireEvent.pointerDown(card, { button: 0, clientX: 0, pointerId: 1 });
        fireEvent.pointerMove(card, { clientX: end, pointerId: 1 });
        fireEvent.pointerUp(card, { clientX: end, pointerId: 1 });
      }
      expect(screen.getByRole('status')).toHaveTextContent(statement.expert.explanation);
      expect(screen.getByRole('button', { name: 'Read the answer' })).toBeInTheDocument();
      await user.click(
        screen.getByRole('button', { name: i === 8 ? 'See how I did' : 'Next statement' }),
      );
    }
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete.mock.calls[0]![0].summary).toMatch(/all 8/);
  });

  it('plays 5 Easy statements and corrects a fib kindly', async () => {
    const user = userEvent.setup();
    const complete = vi.fn();
    render(<FactOrFib level="easy" complete={complete} seed={3} />);
    for (let i = 1; i <= 5; i++) {
      const statement = current('easy');
      // Always say "Fact", so every fib is gently corrected.
      await user.click(screen.getByRole('button', { name: 'Fact' }));
      if (!statement.fact) {
        expect(screen.getByRole('status')).toHaveTextContent('Not quite: that one is a fib.');
        expect(screen.getByRole('status')).toHaveTextContent(/Good thinking! Actually,/);
      }
      expect(screen.queryByText(/wrong/i)).not.toBeInTheDocument();
      await user.click(
        screen.getByRole('button', { name: i === 5 ? 'See how I did' : 'Next card' }),
      );
    }
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('ignores a short drag and a second answer', async () => {
    const user = userEvent.setup();
    render(<FactOrFib level="easy" complete={vi.fn()} seed={1} />);
    const statement = current('easy');
    const card = screen.getByText(statement.easy.text).parentElement!;
    fireEvent.pointerDown(card, { button: 0, clientX: 0, pointerId: 1 });
    fireEvent.pointerUp(card, { clientX: 30, pointerId: 1 });
    expect(screen.getByRole('button', { name: 'Fact' })).toBeInTheDocument();
    await user.keyboard('{ArrowRight}');
    await user.keyboard('{ArrowLeft}');
    expect(screen.getByText(/right$/)).toHaveTextContent(statement.fact ? '1 right' : '0 right');
  });
});
