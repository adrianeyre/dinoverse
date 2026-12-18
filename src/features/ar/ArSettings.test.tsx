import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { useSavedState } from '../../lib/storage/store';
import { ArSettings } from '../settings/ArSettings';

const setIntroSeen = (arIntroSeen: boolean) =>
  useSavedState.setState((state) => ({ settings: { ...state.settings, arIntroSeen } }));

describe('ArSettings (#88, AR10, AR15)', () => {
  it('lets a grown-up go through both cards again, with read-aloud', () => {
    setIntroSeen(false);
    render(<ArSettings />);
    const safety = screen.getByRole('complementary', { name: 'Play safe' });
    expect(safety).toHaveTextContent(
      'Ask a grown-up, check the space around you, and don’t walk backwards.',
    );
    const hint = screen.getByRole('complementary', { name: 'A tip from Dino the guide' });
    expect(hint).toHaveTextContent('Point your camera at the floor and move slowly.');
    for (const card of [safety, hint]) {
      expect(within(card).getByRole('button', { name: 'Read aloud' })).toBeVisible();
    }
    expect(screen.getByText('The cards will be shown before the next AR launch.')).toBeVisible();
  });

  it('shows the cards again before the next AR launch when asked', async () => {
    setIntroSeen(true);
    render(<ArSettings />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Show the cards again before the next AR launch' }),
    );
    expect(useSavedState.getState().settings.arIntroSeen).toBe(false);
    expect(screen.getByText('The cards will be shown before the next AR launch.')).toBeVisible();
  });
});
