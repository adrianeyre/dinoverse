import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Creature } from '../../data/schema';
import { getCreature } from '../../data';
import { useSavedState } from '../../lib/storage/store';
import type { SceneProps } from './types';

const scene = vi.hoisted(() => ({
  props: [] as SceneProps[],
  api: {
    rotate: vi.fn(),
    zoom: vi.fn(),
    reset: vi.fn(),
    interact: vi.fn(),
    capture: vi.fn<() => Promise<Blob | null>>(),
  },
}));
const webgl = vi.hoisted(() => ({ available: true }));
const device = vi.hoisted(() => ({ light: false, prefetched: [] as string[] }));

vi.mock('./webgl', () => ({ hasWebGL2: () => webgl.available }));
vi.mock('../../lib/performance', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/performance')>();
  return {
    ...actual,
    prefersLightModels: () => device.light,
    prefetchWhenIdle: (url: string) => {
      device.prefetched.push(url);
      return () => {};
    },
  };
});
vi.mock('./Scene', () => ({
  default: (props: SceneProps) => {
    scene.props.push(props);
    props.apiRef.current = scene.api;
    return (
      <div data-testid="scene">
        {props.models.map((model) => (
          <span
            key={model.url}
            data-testid="model"
            data-url={model.url}
            data-opacity={model.opacity}
          />
        ))}
        {props.hotspots.map((hotspot) => (
          <button key={hotspot.id} type="button" onClick={() => props.onSelectHotspot(hotspot)}>
            {hotspot.label}
          </button>
        ))}
      </div>
    );
  },
}));

const { Viewer } = await import('./Viewer');
const rex = getCreature('tyrannosaurus-rex')!;
const base = import.meta.env.BASE_URL;
const lastProps = () => scene.props.at(-1)!;
const modelUrls = async () =>
  (await screen.findAllByTestId('model')).map((model) => model.getAttribute('data-url'));

beforeEach(async () => {
  scene.props = [];
  webgl.available = true;
  device.light = false;
  device.prefetched = [];
  const { useQuality } = await import('../../lib/performance');
  useQuality.getState().setLow(false);
  vi.clearAllMocks();
  useSavedState.getState().resetAll();
});

describe('Viewer', () => {
  it('loads only the Life model first, and the Fossil model only after toggling', async () => {
    render(<Viewer creature={rex} />);
    expect(await modelUrls()).toEqual([`${base}models/t-rex-life.glb`]);
    await userEvent.click(screen.getByRole('button', { name: /Fossil/ }));
    expect(await modelUrls()).toEqual([`${base}models/t-rex-fossil.glb`]);
    expect(screen.getByRole('button', { name: /Fossil/ })).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows a friendly message and no toggle when there is no fossil model', async () => {
    const lifeOnly: Creature = { ...rex, models: { life: rex.models.life } };
    render(<Viewer creature={lifeOnly} />);
    expect(await screen.findByText(/No fossil view yet/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Fossil/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Blend/ })).not.toBeInTheDocument();
    expect(await modelUrls()).toEqual([`${base}models/t-rex-life.glb`]);
  });

  it('offers a crossfade slider only when the models are aligned (V9)', async () => {
    render(<Viewer creature={rex} />);
    await userEvent.click(await screen.findByRole('button', { name: /Blend/ }));
    const slider = screen.getByRole('slider', { name: /Blend between Life and Fossil/ });
    expect(await modelUrls()).toHaveLength(2);
    fireEvent.change(slider, { target: { value: '30' } });
    expect(lastProps().models.map((model) => model.opacity)).toEqual([0.7, 0.3]);

    const unaligned: Creature = { ...rex, models: { ...rex.models, aligned: false } };
    render(<Viewer creature={unaligned} />);
    expect(screen.getAllByRole('button', { name: /Blend/ })).toHaveLength(1);
  });

  it('shows only the hotspots for the active view, and their fact with read-aloud', async () => {
    render(<Viewer creature={rex} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Teeth' }));
    expect(screen.getByRole('heading', { name: 'Teeth' })).toBeInTheDocument();
    expect(screen.getByText(/50 to 60 teeth/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Read aloud/ })).toBeInTheDocument();
    expect(lastProps().hotspots.map((h) => h.id)).toEqual(
      rex.hotspots.filter((h) => h.view !== 'fossil').map((h) => h.id),
    );
    expect(lastProps().hotspots.map((h) => h.id)).toContain('eyes');

    await userEvent.click(screen.getByRole('button', { name: /Fossil/ }));
    expect(lastProps().hotspots.map((h) => h.id)).toEqual([
      'skull',
      'ribs',
      'thigh-bone',
      'tail-bones',
    ]);
    expect(screen.queryByRole('heading', { name: 'Teeth' })).not.toBeInTheDocument();
  });

  it('hides and shows the hotspot labels, and remembers the choice', async () => {
    render(<Viewer creature={rex} />);
    const labels = await screen.findByRole('button', { name: /Labels/ });
    expect(labels).toHaveAttribute('aria-pressed', 'true');
    expect(lastProps().hotspots.length).toBeGreaterThan(0);
    await userEvent.click(labels);
    expect(labels).toHaveAttribute('aria-pressed', 'false');
    expect(lastProps().hotspots).toEqual([]);
    expect(useSavedState.getState().settings.showLabels).toBe(false);
    await userEvent.click(labels);
    expect(lastProps().hotspots.length).toBeGreaterThan(0);
  });

  it('stands the Creature in its habitat when Habitat is on, and says what the photo shows', async () => {
    render(<Viewer creature={rex} />);
    const habitat = await screen.findByRole('button', { name: /Habitat/ });
    expect(habitat).toHaveAttribute('aria-pressed', 'false');
    expect(lastProps().habitat ?? null).toBeNull();
    expect(screen.queryByTestId('habitat-caption')).not.toBeInTheDocument();
    await userEvent.click(habitat);
    expect(habitat).toHaveAttribute('aria-pressed', 'true');
    expect(lastProps().habitat).toMatchObject({
      id: 'forest',
      url: `${base}images/habitats/forest-4k.jpg`,
    });
    const caption = screen.getByTestId('habitat-caption');
    expect(caption).toHaveTextContent(/Habitat: Conifer forest/);
    expect(caption).toHaveTextContent(/Photo by Andreas Mischok/);
    expect(useSavedState.getState().settings.habitat).toBe(true);
    await userEvent.click(habitat);
    expect(lastProps().habitat ?? null).toBeNull();
  });

  it('uses the lighter habitat photo on light devices', async () => {
    device.light = true;
    useSavedState.getState().updateSettings({ habitat: true });
    render(<Viewer creature={rex} />);
    await screen.findByTestId('scene');
    expect(lastProps().habitat?.url).toBe(`${base}images/habitats/forest-2k.jpg`);
  });

  it('orbits with arrow keys, zooms with + and -, and resets the view', async () => {
    render(<Viewer creature={rex} />);
    const stage = await screen.findByTestId('viewer-stage');
    stage.focus();
    await userEvent.keyboard('{ArrowLeft}{ArrowRight}{ArrowUp}{ArrowDown}+-');
    expect(scene.api.rotate).toHaveBeenCalledTimes(4);
    expect(scene.api.rotate.mock.calls[0]![0]).toBeLessThan(0);
    expect(scene.api.zoom.mock.calls.map(([factor]) => factor < 1)).toEqual([true, false]);
    await userEvent.click(screen.getByRole('button', { name: /Reset view/ }));
    expect(scene.api.reset).toHaveBeenCalledOnce();
  });

  it('turns auto-rotate on by default, and off when the setting is off or motion is reduced', async () => {
    const { unmount } = render(<Viewer creature={rex} />);
    await screen.findByTestId('scene');
    expect(lastProps().autoRotate).toBe(true);
    unmount();

    useSavedState.getState().updateSettings({ autoRotate: false });
    const second = render(<Viewer creature={rex} />);
    await screen.findByTestId('scene');
    expect(lastProps().autoRotate).toBe(false);
    second.unmount();

    useSavedState.getState().updateSettings({ autoRotate: true, reducedMotion: true });
    render(<Viewer creature={rex} />);
    await screen.findByTestId('scene');
    expect(lastProps().autoRotate).toBe(false);
  });

  it('shows the static image and a friendly message without WebGL2', () => {
    webgl.available = false;
    render(<Viewer creature={rex} />);
    expect(screen.getByRole('img', { name: rex.image.alt })).toBeInTheDocument();
    expect(screen.getByText(/can't show 3D models/)).toBeInTheDocument();
    expect(screen.queryByTestId('scene')).not.toBeInTheDocument();
  });
});

describe('Viewer performance and credits (#43, #29)', () => {
  const withLod: Creature = {
    ...rex,
    models: {
      ...rex.models,
      life: { ...rex.models.life, lod: 'models/t-rex-life-lod.glb' },
      fossil: { ...rex.models.fossil!, lod: 'models/t-rex-fossil-lod.glb' },
    },
  };

  it('credits the model on screen with "Model by …"', async () => {
    render(<Viewer creature={rex} />);
    expect(screen.getByTestId('model-credit')).toHaveTextContent(/^Model by /);
  });

  it('uses the LOD file on light devices', async () => {
    device.light = true;
    render(<Viewer creature={withLod} />);
    expect(await modelUrls()).toEqual([`${base}models/t-rex-life-lod.glb`]);
  });

  it('switches to the LOD file and low quality when the frame rate stays low', async () => {
    const { act } = await import('react');
    render(<Viewer creature={withLod} />);
    expect(await modelUrls()).toEqual([`${base}models/t-rex-life.glb`]);
    expect(lastProps().lowQuality).toBe(false);
    act(() => lastProps().onLowFrameRate!());
    expect(await modelUrls()).toEqual([`${base}models/t-rex-life-lod.glb`]);
    expect(lastProps().lowQuality).toBe(true);
  });

  it('preloads the other view only after the first model has loaded', async () => {
    const { act } = await import('react');
    render(<Viewer creature={rex} />);
    await modelUrls();
    expect(device.prefetched).toEqual([]);
    act(() => lastProps().onModelLoaded!());
    expect(device.prefetched).toEqual([`${base}models/t-rex-fossil.glb`]);
  });
});

describe('Save a picture (#97, V14)', () => {
  const png = new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47])], { type: 'image/png' });
  let clicked: HTMLAnchorElement[];

  beforeEach(() => {
    clicked = [];
    URL.createObjectURL = vi.fn(() => 'blob:dinoverse/picture');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this);
    });
  });

  it('is ready once the model has loaded, and downloads a PNG of the view', async () => {
    const { act } = await import('react');
    scene.api.capture.mockResolvedValue(png);
    render(<Viewer creature={rex} />);
    const button = screen.getByRole('button', { name: /Save a picture/ });
    expect(button).toBeDisabled();
    await screen.findByTestId('scene');
    act(() => lastProps().onModelLoaded!());
    expect(button).toBeEnabled();

    await userEvent.click(button);
    expect(scene.api.capture).toHaveBeenCalledOnce();
    expect(URL.createObjectURL).toHaveBeenCalledWith(png);
    expect(clicked).toHaveLength(1);
    expect(clicked[0]!.download).toBe('dinoverse-tyrannosaurus-rex-life.png');
    expect(clicked[0]!.href).toBe('blob:dinoverse/picture');
    expect(clicked[0]!.isConnected).toBe(false);
    expect(await screen.findByRole('status')).toHaveTextContent(/Picture saved/);
  });

  it('names the picture after the view on screen', async () => {
    const { act } = await import('react');
    scene.api.capture.mockResolvedValue(png);
    render(<Viewer creature={rex} />);
    await screen.findByTestId('scene');
    act(() => lastProps().onModelLoaded!());
    await userEvent.click(screen.getByRole('button', { name: /Fossil/ }));
    await userEvent.click(screen.getByRole('button', { name: /Save a picture/ }));
    expect(clicked[0]!.download).toBe('dinoverse-tyrannosaurus-rex-fossil.png');
  });

  it('says sorry and downloads nothing when the picture could not be made', async () => {
    const { act } = await import('react');
    scene.api.capture.mockResolvedValue(null);
    render(<Viewer creature={rex} />);
    await screen.findByTestId('scene');
    act(() => lastProps().onModelLoaded!());
    await userEvent.click(screen.getByRole('button', { name: /Save a picture/ }));
    expect(clicked).toHaveLength(0);
    expect(screen.getByText(/the picture didn't work/)).toBeInTheDocument();
  });
});

describe('Animation playback (#98, V11)', () => {
  const withClips = async (clips: string[]) => {
    const { act } = await import('react');
    await screen.findByTestId('scene');
    act(() => lastProps().onAnimations!(clips));
  };

  it('shows no controls for a model without animations', async () => {
    render(<Viewer creature={rex} />);
    await withClips([]);
    expect(screen.queryByRole('group', { name: 'Make it move' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Play$|^Pause$/ })).not.toBeInTheDocument();
    expect(lastProps().animation).toEqual({ clip: null, playing: false });
  });

  it('plays an idle clip by itself, and lets the child choose another or pause', async () => {
    render(<Viewer creature={rex} />);
    await withClips(['Walk', 'Idle']);
    expect(screen.getByRole('combobox', { name: 'Move' })).toHaveValue('Idle');
    expect(lastProps().animation).toEqual({ clip: 'Idle', playing: true });

    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Move' }), 'Walk');
    expect(lastProps().animation).toEqual({ clip: 'Walk', playing: true });

    await userEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(lastProps().animation).toEqual({ clip: 'Walk', playing: false });
    expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
  });

  it('does not autoplay a clip that is not an idle one', async () => {
    render(<Viewer creature={rex} />);
    await withClips(['Walk']);
    expect(screen.getByText('Walk')).toBeInTheDocument();
    expect(lastProps().animation).toEqual({ clip: 'Walk', playing: false });
  });

  it('stays still under reduced motion until the child presses Play', async () => {
    useSavedState.getState().updateSettings({ reducedMotion: true });
    render(<Viewer creature={rex} />);
    await withClips(['Idle', 'Walk']);
    expect(lastProps().animation).toEqual({ clip: 'Idle', playing: false });
    await userEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(lastProps().animation).toEqual({ clip: 'Idle', playing: true });
  });

  it('stops an idle clip that was playing by itself when reduced motion is turned on', async () => {
    const { act } = await import('react');
    render(<Viewer creature={rex} />);
    await withClips(['Idle']);
    expect(lastProps().animation!.playing).toBe(true);
    act(() => useSavedState.getState().updateSettings({ reducedMotion: true }));
    expect(lastProps().animation!.playing).toBe(false);
  });

  it('hides the controls while blending Life and Fossil', async () => {
    render(<Viewer creature={rex} />);
    await withClips(['Idle']);
    expect(screen.getByRole('group', { name: 'Make it move' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Blend/ }));
    expect(screen.queryByRole('group', { name: 'Make it move' })).not.toBeInTheDocument();
  });
});
