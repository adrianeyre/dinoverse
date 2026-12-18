import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSavedState } from '../../../lib/storage/store';
import { seededRandom } from '../../quiz/generate';
import { GameShell } from '../GameShell';
import { getGame } from '../registry';
import { bonesForLevel, boneName, getSkeleton } from '../skeletons/skeletons';
import type { Level } from '../../../lib/storage/state';
import { BuildADinosaur } from './BuildADinosaurGame';

const renderGame = (level: Level, complete = vi.fn()) => {
  render(
    <MemoryRouter>
      <BuildADinosaur level={level} complete={complete} random={seededRandom(1)} />
    </MemoryRouter>,
  );
  return complete;
};

const tray = () => screen.getByRole('list', { name: 'Bones to place' });

/** Places every bone left in the tray: tap the bone, then tap its space. */
async function placeAll(creatureId: string, level: Level) {
  const user = userEvent.setup();
  for (const bone of bonesForLevel(getSkeleton(creatureId)!, level)) {
    const button = within(tray()).queryByRole('button', { name: boneName(bone, level) });
    if (!button) continue;
    await user.click(button);
    await user.click(screen.getByRole('button', { name: `Empty space ${bone.where}` }));
  }
}

describe('Build a Dinosaur (G2)', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it('lets the child choose from at least three Creatures, or be surprised', () => {
    renderGame('easy');
    const choices = screen.getAllByRole('listitem');
    expect(choices.length).toBeGreaterThanOrEqual(4);
    expect(screen.getByRole('button', { name: 'T. rex' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Triceratops' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Stegosaurus' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Surprise me!' })).toBeInTheDocument();
  });

  it('shows empty spaces, sends a wrong bone back with a kind hint, and finishes once', async () => {
    const complete = renderGame('easy');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Triceratops' }));
    expect(screen.getByRole('heading', { name: 'Build Triceratops' })).toHaveFocus();

    // Easy: four bones, four bigger empty spaces.
    const easy = bonesForLevel(getSkeleton('triceratops')!, 'easy');
    expect(easy).toHaveLength(4);
    expect(screen.getAllByRole('button', { name: /^Empty space/ })).toHaveLength(4);

    // Tapping a space before a bone gives a gentle nudge.
    await user.click(screen.getByRole('button', { name: 'Empty space at the back' }));
    expect(screen.getByRole('status')).toHaveTextContent('First choose a bone');

    // The tail in the head's space goes back with a hint. No "wrong".
    const tail = within(tray()).getByRole('button', { name: 'Tail bones' });
    await user.click(tail);
    expect(tail).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Empty space at the very front' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Not quite! That looks like a tail bone. Tail bones go at the back to balance the head.',
    );
    expect(screen.queryByText(/wrong/i)).not.toBeInTheDocument();
    expect(within(tray()).getByRole('button', { name: 'Tail bones' })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Empty space/ })).toHaveLength(4);

    // The tail is still chosen, so its own space takes it.
    await user.click(screen.getByRole('button', { name: 'Empty space at the back' }));
    expect(screen.getByRole('status')).toHaveTextContent(
      'Yes! You put the tail bones in the right place.',
    );
    expect(screen.getByText('1 of 4 bones in place')).toBeInTheDocument();

    await placeAll('triceratops', 'easy');
    expect(complete).toHaveBeenCalledTimes(1);
    const result = complete.mock.calls[0]![0];
    expect(result.summary).toBe('You built the Triceratops skeleton with all 4 bones!');
    render(<MemoryRouter>{result.extra}</MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Meet Triceratops' })).toHaveAttribute(
      'href',
      '/creatures/triceratops',
    );
  });

  it('can be played with the keyboard alone, with proper names at Expert', async () => {
    const complete = renderGame('expert');
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Stegosaurus' }));
    const bones = bonesForLevel(getSkeleton('stegosaurus')!, 'expert');
    expect(screen.getAllByRole('button', { name: /^Empty space/ })).toHaveLength(bones.length);
    expect(within(tray()).getByRole('button', { name: 'Thagomizer' })).toBeInTheDocument();

    for (const bone of bones) {
      within(tray()).getByRole('button', { name: bone.expertName }).focus();
      await user.keyboard('{Enter}');
      screen.getByRole('button', { name: `Empty space ${bone.where}` }).focus();
      await user.keyboard('{Enter}');
      // Focus goes back to the bones, not lost with the filled space.
      if (bone !== bones[bones.length - 1])
        expect(tray().contains(document.activeElement)).toBe(true);
    }
    expect(screen.getByRole('status')).toHaveTextContent(/^Yes! You put the .* right place\. /);
    expect(complete).toHaveBeenCalledTimes(1);
  });

  it('runs inside the game shell and ends with the celebration', async () => {
    useSavedState.getState().updateSettings({ level: 'easy' });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <GameShell game={getGame('build-a-dinosaur')!} />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole('button', { name: /Start/ }));
    await user.click(await screen.findByRole('button', { name: 'T. rex' }));
    await placeAll('tyrannosaurus-rex', 'easy');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hooray, you did it!' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/You built the T. rex skeleton with all 4 bones!/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Meet T. rex' })).toBeInTheDocument();
    expect(useSavedState.getState().progress.gameWins['build-a-dinosaur']).toBe(1);
  });
});
