import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useSavedState } from '../lib/storage/store';
import { STORAGE_KEY } from '../lib/storage/state';
import { MuteButton } from './MuteButton';

describe('MuteButton (A4)', () => {
  beforeEach(() => useSavedState.getState().resetAll());

  it('is a toggle button that mutes and unmutes every sound', async () => {
    render(<MuteButton />);
    const button = screen.getByRole('button', { name: 'Mute' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(useSavedState.getState().settings.muted).toBe(true);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)!).state.settings.muted).toBe(true);
    await userEvent.click(button);
    expect(useSavedState.getState().settings.muted).toBe(false);
  });

  it('shows a remembered mute straight away', () => {
    useSavedState.getState().updateSettings({ muted: true });
    render(<MuteButton />);
    expect(screen.getByRole('button', { name: 'Mute' })).toHaveAttribute('aria-pressed', 'true');
  });
});
