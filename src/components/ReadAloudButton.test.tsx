import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { mockSpeech } from '../test/fixtures';
import { useSavedState } from '../lib/storage/store';
import { ReadAloudButton, SpeechSpeedToggle } from './ReadAloudButton';

describe('ReadAloudButton (F2)', () => {
  let speech: ReturnType<typeof mockSpeech>;
  afterEach(() => {
    speech?.restore();
    useSavedState.getState().resetAll();
  });

  it('reads the text with the saved speed, and stops when pressed again', async () => {
    speech = mockSpeech([{}]);
    useSavedState.getState().updateSettings({ speechRate: 0.7 });
    render(<ReadAloudButton text="T. rex had tiny arms." />);
    const button = screen.getByRole('button', { name: /Read aloud/ });
    await userEvent.click(button);
    expect(speech.spoken).toEqual([
      expect.objectContaining({ text: 'T. rex had tiny arms.', rate: 0.7 }),
    ]);
    const stop = screen.getByRole('button', { name: 'Stop reading' });
    expect(stop).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(stop);
    expect(screen.getByRole('button', { name: /Read aloud/ })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
    expect(speech.spoken).toHaveLength(1);
  });

  it('is switched off while Mute is on, and says nothing (A4)', async () => {
    speech = mockSpeech([{}]);
    useSavedState.getState().updateSettings({ muted: true });
    render(<ReadAloudButton text="Shh" />);
    const button = screen.getByRole('button', { name: /Read aloud/ });
    expect(button).toBeDisabled();
    await userEvent.click(button);
    expect(speech.spoken).toEqual([]);
  });

  it('goes back to "Read aloud" when the speech finishes', async () => {
    speech = mockSpeech([{}]);
    render(<ReadAloudButton text="Roar" />);
    await userEvent.click(screen.getByRole('button', { name: /Read aloud/ }));
    act(() => speech.finish());
    expect(screen.getByRole('button', { name: /Read aloud/ })).toBeInTheDocument();
  });

  it('is disabled with an explanation when only remote voices exist', () => {
    speech = mockSpeech([{ localService: false }]);
    render(<ReadAloudButton text="Hello" />);
    const button = screen.getByRole('button', { name: /Read aloud/ });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('title', expect.stringMatching(/no voice built in/));
  });

  it('stops speaking when it leaves the screen', async () => {
    speech = mockSpeech([{}]);
    const { unmount } = render(<ReadAloudButton text="Bye" />);
    await userEvent.click(screen.getByRole('button', { name: /Read aloud/ }));
    let cancelled = false;
    const original = window.speechSynthesis.cancel;
    window.speechSynthesis.cancel = () => {
      cancelled = true;
      original();
    };
    unmount();
    expect(cancelled).toBe(true);
  });

  it('remembers the Slow / Normal speed in saved state', async () => {
    speech = mockSpeech([{}]);
    render(<SpeechSpeedToggle />);
    await userEvent.click(screen.getByRole('button', { name: 'Slow' }));
    expect(useSavedState.getState().settings.speechRate).toBe(0.7);
    expect(screen.getByRole('button', { name: 'Slow' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'Normal' }));
    expect(useSavedState.getState().settings.speechRate).toBe(1);
  });
});
