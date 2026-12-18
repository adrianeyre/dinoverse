import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { volcanoParamsSchema } from '../../data/schema';
import { VOLCANO_TYPE_IDS } from '../../data/volcano-params';
import { useQuality } from '../../lib/performance';
import { useSavedState } from '../../lib/storage/store';
import type { VolcanoSceneProps } from './scene-types';

const webgl = vi.hoisted(() => ({ available: true }));
const scene = vi.hoisted(() => ({ props: [] as VolcanoSceneProps[] }));
const gesture = vi.hoisted(() => ({ started: 0, cancelled: 0 }));

vi.mock('../viewer/webgl', () => ({ hasWebGL2: () => webgl.available }));
// The sound loops wait for a tap; here they only count starts and stops.
vi.mock('../../lib/audio/gesture', () => ({
  afterUserGesture: () => {
    gesture.started += 1;
    return () => {
      gesture.cancelled += 1;
    };
  },
  usePageVisible: () => true,
}));
// WebGL does not exist in jsdom, so a stand-in scene shows what the page asked it to draw.
vi.mock('./scene/VolcanoScene', () => ({
  default: (props: VolcanoSceneProps) => {
    scene.props.push(props);
    return (
      <div
        data-testid="volcano-scene"
        data-type={props.params.type}
        data-erupting={String(props.erupting)}
        data-paused={String(props.paused)}
      />
    );
  },
}));

const { VolcanoMakerPage } = await import('./VolcanoMakerPage');

const renderAt = (path: string) => {
  const router = createMemoryRouter(
    [
      { path: '/volcano', element: <VolcanoMakerPage /> },
      { path: '/volcano/:id', element: <VolcanoMakerPage /> },
      { path: '/journal', element: <h1>Journal</h1> },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
  return router;
};

const lastScene = () => scene.props.at(-1)!;
const volcanoes = () => useSavedState.getState().progress.volcanoes;

beforeEach(() => {
  webgl.available = true;
  scene.props = [];
  gesture.started = 0;
  gesture.cancelled = 0;
});
afterEach(() => {
  vi.useRealTimers();
  useSavedState.getState().resetAll();
});

describe('Volcano Maker page (C8)', () => {
  it('shows the friendly message and six fact cards without WebGL2 (V-M8)', () => {
    webgl.available = false;
    renderAt('/volcano');
    expect(screen.getByTestId('viewer-fallback')).toHaveTextContent(
      "Your browser can't show 3D models right now",
    );
    const cards = within(screen.getByRole('list', { name: 'Volcano types' })).getAllByRole(
      'listitem',
    );
    expect(cards).toHaveLength(6);
    expect(screen.queryByTestId('volcano-stage')).toBeNull();
    expect(screen.getByRole('heading', { name: /Did you know/ })).toBeVisible();
  });

  it('moves between the option tabs with the arrow keys, Home and End', async () => {
    const user = userEvent.setup();
    renderAt('/volcano');
    const tabs = within(screen.getByRole('tablist', { name: 'Volcano options' })).getAllByRole(
      'tab',
    );
    ['Type', 'Shape', 'Rock', 'Lava', 'Eruption', 'Setting'].forEach((name, i) =>
      expect(tabs[i]).toHaveAccessibleName(name),
    );
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveAttribute('tabindex', '-1');

    tabs[0]!.focus();
    await user.keyboard('{ArrowRight}');
    expect(tabs[1]).toHaveFocus();
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Shape');
    expect(screen.getByRole('slider', { name: /Height/ })).toBeVisible();

    await user.keyboard('{End}');
    expect(tabs[5]).toHaveFocus();
    await user.keyboard('{ArrowRight}');
    expect(tabs[0]).toHaveFocus();
    await user.keyboard('{ArrowLeft}');
    expect(tabs[5]).toHaveFocus();
    await user.keyboard('{Home}');
    expect(tabs[0]).toHaveFocus();
  });

  it('starts a new type from its own shape and shows its fact (V-M1)', async () => {
    const user = userEvent.setup();
    renderAt('/volcano?type=shield');
    await user.click(screen.getByRole('tab', { name: 'Shape' }));
    const height = screen.getByRole('slider', { name: /Height/ });
    expect(height).toHaveValue('30');

    await user.click(screen.getByRole('tab', { name: 'Type' }));
    const choice = screen.getByRole('button', { name: /Stratovolcano/ });
    await user.click(choice);
    expect(choice).toHaveAttribute('aria-pressed', 'true');
    expect(lastScene().params.type).toBe('stratovolcano');
    const fact = screen.getByTestId('volcano-type-fact');
    expect(within(fact).getByRole('heading', { name: 'Stratovolcano' })).toBeVisible();
    expect(fact).toHaveTextContent('A real one: Mount Fuji');

    await user.click(screen.getByRole('tab', { name: 'Shape' }));
    expect(screen.getByRole('slider', { name: /Height/ })).toHaveValue('85');
  });

  it('Surprise me always makes a valid Volcano', async () => {
    const user = userEvent.setup();
    renderAt('/volcano');
    const surprise = screen.getByRole('button', { name: /Surprise me/ });
    const types = new Set<string>();
    for (let i = 0; i < 100; i++) {
      await user.click(surprise);
      const { params } = lastScene();
      expect(volcanoParamsSchema.safeParse(params).success).toBe(true);
      types.add(params.type);
    }
    expect(types.size).toBe(VOLCANO_TYPE_IDS.length);
  });

  it('describes the Volcano in words once the sliders settle', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderAt('/volcano?type=caldera');
    const description = screen.getByTestId('volcano-description');
    expect(description).toHaveAttribute('aria-live', 'polite');
    const before = description.textContent;
    expect(before).toMatch(/caldera/i);

    await user.click(screen.getByRole('tab', { name: 'Type' }));
    await user.click(screen.getByRole('button', { name: /Lava dome/ }));
    expect(description.textContent).toBe(before);
    act(() => vi.advanceTimersByTime(800));
    expect(description.textContent).toMatch(/lava dome/i);
  });

  it('erupts and pauses from the keyboard, and the sounds follow Pause and mute (V-M6, V-M7)', async () => {
    const user = userEvent.setup();
    renderAt('/volcano');
    expect(lastScene().erupting).toBe(false);
    expect(screen.getByTestId('volcano-captions')).toHaveTextContent(/rumble/i);
    expect(gesture.started).toBe(1);

    const erupt = screen.getByRole('button', { name: /Erupt!/ });
    erupt.focus();
    await user.keyboard('{Enter}');
    expect(lastScene().erupting).toBe(true);

    const pause = screen.getByRole('button', { name: /Pause/ });
    pause.focus();
    await user.keyboard(' ');
    expect(pause).toHaveAttribute('aria-pressed', 'true');
    expect(lastScene().paused).toBe(true);
    expect(screen.queryByTestId('volcano-captions')).toBeNull();
    expect(gesture.cancelled).toBe(1);
    expect(screen.getByTestId('volcano-description')).toBeInTheDocument();

    await user.keyboard(' ');
    expect(lastScene().paused).toBe(false);
    expect(gesture.started).toBe(2);

    act(() => useSavedState.getState().updateSettings({ muted: true }));
    expect(screen.queryByTestId('volcano-captions')).toBeNull();
    expect(gesture.cancelled).toBe(2);
  });

  it('names, saves to the Journal, reopens unchanged and deletes (V-M9)', async () => {
    const user = userEvent.setup();
    const router = renderAt('/volcano?type=cinder-cone');
    const name = screen.getByRole('textbox', { name: 'Name your Volcano' });
    await user.type(name, 'Mount Roar');
    await user.click(screen.getByRole('button', { name: /Save to my Journal/ }));

    const [volcano] = volcanoes();
    expect(volcano).toMatchObject({ name: 'Mount Roar', params: { type: 'cinder-cone' } });
    expect(router.state.location.pathname).toBe(`/volcano/${volcano!.id}`);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Change Mount Roar' }),
    ).toBeVisible();
    expect(screen.getByText('Saved to your Journal!')).toBeVisible();
    expect(screen.getByRole('status', { name: 'New rewards' })).toHaveTextContent(/Volcanologist/);
    expect(lastScene().params).toEqual(volcano!.params);

    await user.click(screen.getByRole('button', { name: /Delete/ }));
    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByRole('button', { name: 'No, keep it' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Yes, delete it' }));
    expect(volcanoes()).toEqual([]);
    expect(router.state.location.pathname).toBe('/journal');
  });

  it('drops to low quality when the frame rate stays low (§11.4)', () => {
    renderAt('/volcano');
    expect(lastScene().lowQuality).toBe(false);
    act(() => lastScene().onLowFrameRate?.());
    expect(lastScene().lowQuality).toBe(true);
    act(() => useQuality.getState().setLow(false));
  });

  it('says when a saved Volcano cannot be found', () => {
    renderAt('/volcano/volcano-missing');
    expect(screen.getByRole('heading', { name: "We can't find that Volcano" })).toBeVisible();
  });
});
