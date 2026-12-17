import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeAudioContext } from '../../test/fake-audio';
import { useSavedState } from '../../lib/storage/store';
import { SoundSettings } from './SoundSettings';

describe('Sound settings (A2–A4)', () => {
  beforeEach(() => useSavedState.getState().resetAll());
  afterEach(() => vi.unstubAllGlobals());

  it('sets the volume with a slider, remembered in saved state', () => {
    render(<SoundSettings />);
    const slider = screen.getByRole('slider', { name: /Volume/ });
    expect(slider).toHaveValue('80');
    expect(slider).toHaveAttribute('aria-valuetext', '80%');
    fireEvent.change(slider, { target: { value: '35' } });
    expect(useSavedState.getState().settings.volume).toBe(0.35);
    expect(slider).toHaveAttribute('aria-valuetext', '35%');
  });

  it('turns Sound effects and world map ambience on and off; ambience starts off', async () => {
    render(<SoundSettings />);
    const ambience = screen.getByRole('switch', { name: /World map ambience/ });
    expect(ambience).not.toBeChecked();
    await userEvent.click(ambience);
    expect(useSavedState.getState().settings.ambient).toBe(true);
    await userEvent.click(screen.getByRole('switch', { name: /Sound effects/ }));
    expect(useSavedState.getState().settings.sound).toBe(false);
  });

  it('plays a sample at the chosen volume', async () => {
    const audio = installFakeAudioContext();
    render(<SoundSettings />);
    await userEvent.click(screen.getByRole('button', { name: /Try it/ }));
    expect(audio.context()!.oscillators.length).toBeGreaterThan(0);
    expect(audio.context()!.master.gain.value).toBe(0.8);
  });

  it('explains that Mute is on', () => {
    useSavedState.getState().updateSettings({ muted: true });
    render(<SoundSettings />);
    expect(screen.getByText(/Mute is on, so nothing plays/)).toBeInTheDocument();
  });
});
