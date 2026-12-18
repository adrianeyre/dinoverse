import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Level } from '../../../lib/storage/state';
import { useSavedState } from '../../../lib/storage/store';
import { seededRandom } from '../../quiz/generate';
import { GameShell } from '../GameShell';
import { getGame } from '../registry';
import { bonesForLevel, boneName, getSkeleton } from '../skeletons/skeletons';
import { BRUSH_RADIUS } from './dig';
import { FossilDig } from './FossilDigGame';

/** Brushes the whole dig site with the keyboard, row by row. */
function sweepWithKeyboard(level: Level) {
  const site = screen.getByRole('application', { name: 'Dig site' });
  site.focus();
  const press = (key: string, times: number) => {
    for (let i = 0; i < times; i++) fireEvent.keyDown(site, { key });
  };
  const step = BRUSH_RADIUS[level];
  const across = Math.ceil(640 / step);
  const down = Math.ceil(360 / step);
  // Start in the top-left corner.
  press('ArrowUp', down);
  press('ArrowLeft', across);
  for (let row = 0; row <= down; row++) {
    press(row % 2 ? 'ArrowLeft' : 'ArrowRight', across);
    press('ArrowDown', 1);
  }
  press(' ', 1);
}

const tray = () => screen.getByRole('list', { name: 'Bones to place' });

describe('Fossil Dig (G1)', () => {
  beforeEach(() => {
    // jsdom has no canvas; the game still works without drawing the dirt.
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    useSavedState.getState().resetAll();
  });

  it('is dug with the keyboard, built like a jigsaw, and reveals the Creature', async () => {
    const complete = vi.fn();
    const skeleton = getSkeleton('tyrannosaurus-rex')!;
    render(
      <MemoryRouter>
        <FossilDig level="easy" complete={complete} skeleton={skeleton} random={seededRandom(5)} />
      </MemoryRouter>,
    );
    const bones = bonesForLevel(skeleton, 'easy');
    expect(bones).toHaveLength(4);
    expect(screen.getByText('Bones found: 0 of 4')).toBeInTheDocument();

    // A single brush is not enough to find anything.
    const site = screen.getByRole('application', { name: 'Dig site' });
    fireEvent.keyDown(site, { key: 'Enter' });
    expect(screen.getByText('Bones found: 0 of 4')).toBeInTheDocument();

    sweepWithKeyboard('easy');
    expect(screen.getByText('Bones found: 4 of 4')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(
      /You found the .*! That is all the bones! Now build the skeleton\./,
    );
    const found = within(screen.getByRole('list', { name: 'Bones you found' }));
    for (const bone of bones) expect(found.getByText(bone.label)).toBeInTheDocument();

    const user = userEvent.setup();
    const build = screen.getByRole('button', { name: /Build the skeleton/ });
    expect(build).toHaveFocus();
    await user.click(build);
    expect(screen.getByRole('heading', { name: 'Build the skeleton' })).toHaveFocus();
    // Nothing gives the Creature away before the end.
    expect(screen.getByRole('group', { name: 'Mystery skeleton' })).toBeInTheDocument();

    // A bone in the wrong space goes back with a hint.
    const tail = bones.find((bone) => bone.id === 'tail')!;
    await user.click(within(tray()).getByRole('button', { name: 'Tail bones' }));
    await user.click(screen.getByRole('button', { name: 'Empty space in the middle' }));
    expect(screen.getByRole('status')).toHaveTextContent(`That looks like ${tail.looksLike}.`);

    // Still chosen, so tapping its own space puts it in.
    await user.click(screen.getByRole('button', { name: `Empty space ${tail.where}` }));
    expect(screen.getByText('1 of 4 bones in place')).toBeInTheDocument();

    for (const bone of bones.filter((b) => b !== tail)) {
      await user.click(within(tray()).getByRole('button', { name: boneName(bone, 'easy') }));
      await user.click(screen.getByRole('button', { name: `Empty space ${bone.where}` }));
    }
    expect(complete).toHaveBeenCalledTimes(1);
    const result = complete.mock.calls[0]![0];
    expect(result.summary).toBe('You dug up 4 bones and built the skeleton. It was T. rex!');
    render(<MemoryRouter>{result.extra}</MemoryRouter>);
    expect(screen.getByText('It was T. rex!')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Tyrannosaurus/ })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Meet T. rex' })).toHaveAttribute(
      'href',
      '/creatures/tyrannosaurus-rex',
    );
  });

  it('reveals bones when the dirt is rubbed with a finger or mouse', () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 0;
    });
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
      left: 0,
      top: 0,
      width: 640,
      height: 360,
      right: 640,
      bottom: 360,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    render(
      <MemoryRouter>
        <FossilDig
          level="easy"
          complete={vi.fn()}
          skeleton={getSkeleton('brachiosaurus')!}
          random={seededRandom(9)}
        />
      </MemoryRouter>,
    );
    const site = screen.getByRole('application', { name: 'Dig site' });
    // Moving without pressing does not brush.
    fireEvent.pointerMove(site, { clientX: 320, clientY: 180 });
    expect(screen.getByText('Bones found: 0 of 4')).toBeInTheDocument();
    for (let y = 0; y <= 360; y += 60) {
      fireEvent.pointerDown(site, { button: 0, clientX: 0, clientY: y, pointerId: 1 });
      for (let x = 0; x <= 640; x += 80) {
        fireEvent.pointerMove(site, { clientX: x, clientY: y, pointerId: 1 });
      }
      fireEvent.pointerUp(site, { pointerId: 1 });
    }
    expect(screen.getByText('Bones found: 4 of 4')).toBeInTheDocument();
  });

  it('has more bones with proper names and explanations at Expert', () => {
    const skeleton = getSkeleton('stegosaurus')!;
    render(
      <MemoryRouter>
        <FossilDig level="expert" complete={vi.fn()} skeleton={skeleton} random={seededRandom(2)} />
      </MemoryRouter>,
    );
    const count = bonesForLevel(skeleton, 'expert').length;
    expect(count).toBeGreaterThan(4);
    expect(screen.getByText(`Bones found: 0 of ${count}`)).toBeInTheDocument();
    sweepWithKeyboard('expert');
    expect(screen.getByText(`Bones found: ${count} of ${count}`)).toBeInTheDocument();
    const found = within(screen.getByRole('list', { name: 'Bones you found' }));
    expect(found.getByText('Femur and back leg')).toBeInTheDocument();
    expect(found.getByText('Thagomizer')).toBeInTheDocument();
  });

  it('runs inside the game shell: the Creature is picked at random and the win is recorded', async () => {
    useSavedState.getState().updateSettings({ level: 'easy' });
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <GameShell game={getGame('fossil-dig')!} />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole('button', { name: /Start/ }));
    await screen.findByRole('application', { name: 'Dig site' });
    sweepWithKeyboard('easy');
    await user.click(screen.getByRole('button', { name: /Build the skeleton/ }));
    // Place whatever is in the tray, using each bone's own space.
    for (let i = 0; i < 4; i++) {
      const button = within(tray()).getAllByRole('button')[0]!;
      const id = button.getAttribute('data-tray-bone')!;
      await user.click(button);
      await user.click(document.querySelector<HTMLElement>(`[data-drop-target="${id}"]`)!);
    }
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hooray, you did it!' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/It was .*!/, { selector: 'p:not([class*="message"])' })).toBeVisible();
    expect(screen.getByRole('link', { name: /^Meet / })).toBeInTheDocument();
    expect(useSavedState.getState().progress.gameWins['fossil-dig']).toBe(1);
  });
});
