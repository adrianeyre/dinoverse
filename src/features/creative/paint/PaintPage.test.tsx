import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Painting } from '../../../lib/storage/state';
import { useSavedState } from '../../../lib/storage/store';
import type { PaintSceneProps } from './PaintScene';

const webgl = vi.hoisted(() => ({ available: true }));
const scene = vi.hoisted(() => ({ props: [] as PaintSceneProps[] }));

vi.mock('../../viewer/webgl', () => ({ hasWebGL2: () => webgl.available }));
// WebGL does not exist in jsdom, so a stand-in scene lets tests "tap" parts of the model.
vi.mock('./PaintScene', () => ({
  default: (props: PaintSceneProps) => {
    scene.props.push(props);
    return (
      <div data-testid="paint-scene" data-url={props.url}>
        <button type="button" onClick={() => props.onPick('tail')}>
          Tap the tail on the model
        </button>
      </div>
    );
  },
}));

const { PaintPage } = await import('./PaintPage');

const renderAt = (path: string) => {
  const router = createMemoryRouter(
    [
      { path: '/creatures/:id/paint', element: <PaintPage /> },
      { path: '/journal', element: <h1>Journal</h1> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
};

const paintings = () => useSavedState.getState().progress.paintings;
const lastColours = () => scene.props.at(-1)!.colours;

beforeEach(() => {
  webgl.available = true;
  scene.props = [];
});
afterEach(() => useSavedState.getState().resetAll());

describe('Colour a Creature (C2)', () => {
  it('fills a tapped part with the chosen colour and saves the painting', async () => {
    const user = userEvent.setup();
    const router = renderAt('/creatures/tyrannosaurus-rex/paint');
    expect(screen.getByRole('heading', { level: 1, name: 'Colour in T. rex' })).toBeVisible();
    expect(await screen.findByTestId('paint-scene')).toHaveAttribute(
      'data-url',
      expect.stringContaining('models/t-rex-life'),
    );

    const palette = screen.getByRole('group', { name: '1. Pick a colour' });
    await user.click(within(palette).getByRole('button', { name: 'Blue' }));
    await user.click(screen.getByRole('button', { name: 'Tap the tail on the model' }));
    expect(lastColours()).toEqual({ tail: '#3a6fd1' });
    expect(screen.getByRole('button', { name: 'Tail: Blue' })).toBeInTheDocument();

    // Every part can also be coloured with the keyboard, without the 3D model.
    await user.click(within(palette).getByRole('button', { name: 'Pink' }));
    await user.click(screen.getByRole('button', { name: 'Head: not coloured yet' }));
    expect(lastColours()).toEqual({ tail: '#3a6fd1', head: '#ec8fbf' });
    expect(screen.getByRole('status')).toHaveTextContent('Head: Pink');

    await user.click(screen.getByRole('button', { name: /Save to my Journal/ }));
    expect(paintings()).toEqual([
      expect.objectContaining({
        creatureId: 'tyrannosaurus-rex',
        colours: { tail: '#3a6fd1', head: '#ec8fbf' },
      }),
    ]);
    expect(router.state.location.search).toBe(`?painting=${paintings()[0]!.id}`);
    expect(await screen.findByRole('status')).toHaveTextContent('Saved to your Journal!');

    // Saving again updates the same painting.
    await user.click(screen.getByRole('button', { name: 'Legs: not coloured yet' }));
    await user.click(screen.getByRole('button', { name: /Save to my Journal/ }));
    expect(paintings()).toHaveLength(1);
    expect(paintings()[0]!.colours).toEqual({
      tail: '#3a6fd1',
      head: '#ec8fbf',
      legs: '#d64545',
    });
  });

  it('reopens a saved painting and ignores colours for unknown parts', async () => {
    const saved: Painting = {
      id: 'painting-1',
      creatureId: 'tyrannosaurus-rex',
      colours: { head: '#3f9a4a', wings: '#d64545' },
      created: '2026-12-01',
    };
    useSavedState.setState((state) => ({ progress: { ...state.progress, paintings: [saved] } }));
    renderAt('/creatures/tyrannosaurus-rex/paint?painting=painting-1');
    await screen.findByTestId('paint-scene');
    expect(lastColours()).toEqual({ head: '#3f9a4a' });
    expect(screen.getByRole('button', { name: 'Head: Leaf green' })).toBeInTheDocument();
  });

  it('washes all the colours off with Start again', async () => {
    const user = userEvent.setup();
    renderAt('/creatures/tyrannosaurus-rex/paint');
    await user.click(screen.getByRole('button', { name: 'Body: not coloured yet' }));
    await user.click(screen.getByRole('button', { name: /Start again/ }));
    expect(screen.getByRole('button', { name: 'Body: not coloured yet' })).toBeInTheDocument();
  });

  it('still lets the child colour and save without WebGL', async () => {
    webgl.available = false;
    const user = userEvent.setup();
    renderAt('/creatures/tyrannosaurus-rex/paint');
    expect(screen.getByTestId('paint-fallback')).toHaveTextContent(
      "Your browser can't show 3D models right now",
    );
    expect(screen.queryByTestId('paint-scene')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Arms: not coloured yet' }));
    expect(screen.getByRole('img', { name: 'T. rex coloured in: Arms Red.' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: /Save to my Journal/ }));
    expect(paintings()[0]!.colours).toEqual({ arms: '#d64545' });
  });

  it('explains when a Creature cannot be coloured in yet', () => {
    renderAt('/creatures/triceratops/paint');
    expect(screen.getByText(/Triceratops can't be coloured in yet/)).toBeVisible();
    expect(screen.getByRole('link', { name: 'Colour in the T. rex' })).toHaveAttribute(
      'href',
      '/creatures/tyrannosaurus-rex/paint',
    );
  });
});
