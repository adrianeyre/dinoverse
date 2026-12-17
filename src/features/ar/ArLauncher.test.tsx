import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getCreature } from '../../data';
import { useSavedState } from '../../lib/storage/store';
import { makeCreature } from '../../test/fixtures';
import type { ArEnvironment } from './ar-support';

// Read-aloud is recorded rather than spoken. It may say nothing when there is no voice.
const speech = vi.hoisted(() => ({ said: [] as string[] }));
vi.mock('../../lib/speech', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../lib/speech')>();
  return {
    ...actual,
    speak: (text: string) => {
      speech.said.push(text);
      return false;
    },
  };
});

// A stand-in for <model-viewer>: records AR launches and never downloads anything.
const mv = vi.hoisted(() => ({
  canActivate: true,
  reject: false,
  launched: [] as HTMLElement[],
}));
vi.mock('@google/model-viewer', () => {
  if (!customElements.get('model-viewer')) {
    customElements.define(
      'model-viewer',
      class extends HTMLElement {
        static dracoDecoderLocation = 'https://www.gstatic.com/draco/';
        static ktx2TranscoderLocation = 'https://www.gstatic.com/basis/';
        static meshoptDecoderLocation = 'https://unpkg.com/meshopt_decoder.js';
        static lottieLoaderLocation = 'https://cdn.jsdelivr.net/lottie.js';
        loaded = false;
        updateComplete = Promise.resolve(true);
        get canActivateAR() {
          return mv.canActivate;
        }
        async activateAR() {
          mv.launched.push(this);
          if (mv.reject) throw new Error('NotAllowedError: camera permission denied');
        }
        dismissPoster() {}
      },
    );
  }
  return {};
});

const { ArLauncher } = await import('./ArLauncher');
const { sizeSentence } = await import('./ar-support');
const { qrPath } = await import('./qr');
const rex = getCreature('tyrannosaurus-rex')!;
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/140 Mobile Safari/537.36';
const webxrPhone: ArEnvironment = {
  userAgent: ANDROID,
  hasHitTest: true,
  xr: { isSessionSupported: async () => true },
};
const sceneViewerPhone: ArEnvironment = { userAgent: ANDROID };
const iPhone: ArEnvironment = {
  userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1',
  document: { createElement: () => ({ relList: { supports: () => true } }) } as never,
};

/** Fires straight away, as if the panel had scrolled into view. */
class InView {
  constructor(private callback: IntersectionObserverCallback) {}
  observe() {
    queueMicrotask(() =>
      this.callback(
        [{ isIntersecting: true } as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      ),
    );
  }
  disconnect() {}
}

const viewers = () => [...document.querySelectorAll('model-viewer')];

const setIntroSeen = (arIntroSeen: boolean) =>
  useSavedState.setState((state) => ({ settings: { ...state.settings, arIntroSeen } }));

describe('ArLauncher (#86, #87)', () => {
  beforeEach(() => setIntroSeen(true));
  afterEach(() => {
    mv.canActivate = true;
    mv.reject = false;
    mv.launched = [];
    speech.said = [];
    vi.unstubAllGlobals();
  });

  it('shows no AR panel on desktops, and nothing for Creatures without an AR model (AR4)', async () => {
    const desktop = { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Firefox/140' };
    render(<ArLauncher creature={rex} environment={desktop} />);
    expect(
      await screen.findByRole('button', { name: 'Scan to see it in your room' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: /^Life-size/ })).toBeNull();
    const noAr = makeCreature({ id: 'no-ar', name: 'No AR', ar: undefined });
    expect(
      render(<ArLauncher creature={noAr} environment={webxrPhone} />).container,
    ).toBeEmptyDOMElement();
  });

  it('shows size text and Life-size and Table-top buttons for Life and Fossil (AR7, AR12, AR14)', async () => {
    render(<ArLauncher creature={rex} environment={webxrPhone} />);
    expect(
      await screen.findByText('T. rex is about 12 m long, as long as 3 cars.'),
    ).toBeInTheDocument();
    const life = screen.getByRole('group', { name: 'Life view' });
    const fossil = screen.getByRole('group', { name: 'Fossil view' });
    expect(within(life).getByRole('button', { name: /^Life-size: see T\. rex in/ })).toBeVisible();
    expect(
      within(fossil).getByRole('button', { name: /^Life-size: see T\. rex’s skeleton/ }),
    ).toBeVisible();
    // Table-top size appears once WebXR is confirmed.
    expect(
      await within(life).findByRole('button', { name: /^Table-top size: see T\. rex in/ }),
    ).toBeVisible();
    expect(within(fossil).getByRole('button', { name: /^Table-top size/ })).toBeVisible();
    expect(screen.getByText(/about 60 cm long/)).toBeInTheDocument();
    // Nothing is downloaded until the panel is seen or a button is tapped.
    expect(viewers()).toHaveLength(0);
  });

  it('offers only Life-size where Scene Viewer is the only route, as it ignores the scale', async () => {
    const triceratops = getCreature('triceratops')!;
    render(<ArLauncher creature={triceratops} environment={sceneViewerPhone} />);
    await screen.findAllByRole('button', { name: /^Life-size/ });
    expect(screen.queryByRole('button', { name: /Table-top/ })).toBeNull();
    expect(screen.queryByText(/60 cm/)).toBeNull();
  });

  it('opens AR in two taps when model-viewer is not ready yet', async () => {
    render(<ArLauncher creature={rex} environment={iPhone} />);
    await userEvent.click(screen.getByRole('button', { name: /^Life-size: see T\. rex in/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Open T. rex in your room' }));
    expect(mv.launched).toHaveLength(1);
    const viewer = mv.launched[0]!;
    expect(viewer.getAttribute('src')).toMatch(/models\/ar\/t-rex-life-ar\.glb$/);
    expect(viewer.getAttribute('scale')).toBe('1 1 1');
    expect(viewer.getAttribute('ar-scale')).toBe('auto');
    expect(viewer.getAttribute('ar-placement')).toBe('floor');
    expect(viewer.getAttribute('reveal')).toBe('manual');
    expect(viewer.getAttribute('ios-src')).toBeNull();
    // A soft contact shadow (AR8), and any animation the model has plays in AR (AR13).
    expect(viewer.getAttribute('shadow-intensity')).toBe('1');
    expect(viewer.getAttribute('shadow-softness')).toBe('1');
    expect(viewer.hasAttribute('autoplay')).toBe(true);
    // No decoder is ever fetched from a CDN (ADR 0004).
    const statics = customElements.get('model-viewer') as unknown as Record<string, string>;
    for (const key of [
      'dracoDecoderLocation',
      'ktx2TranscoderLocation',
      'meshoptDecoderLocation',
    ]) {
      expect(statics[key]).not.toMatch(/^https?:/);
    }
  });

  it('opens Table-top AR in one tap once the panel has been seen', async () => {
    vi.stubGlobal('IntersectionObserver', InView);
    render(<ArLauncher creature={rex} environment={webxrPhone} />);
    await waitFor(() => expect(viewers()).toHaveLength(4));
    await userEvent.click(screen.getByRole('button', { name: /^Table-top size: see T\. rex in/ }));
    expect(mv.launched).toHaveLength(1);
    const viewer = mv.launched[0]!;
    expect(viewer.getAttribute('scale')).toBe('0.04878 0.04878 0.04878');
    expect(viewer.getAttribute('ar-modes')).toBe('webxr quick-look');
    expect(await screen.findByText(/Didn’t open, or want another go/)).toBeInTheDocument();
  });

  it('opens the Fossil model from the Fossil button', async () => {
    vi.stubGlobal('IntersectionObserver', InView);
    render(<ArLauncher creature={rex} environment={iPhone} />);
    await waitFor(() => expect(viewers()).toHaveLength(4));
    const fossil = screen.getByRole('group', { name: 'Fossil view' });
    await userEvent.click(within(fossil).getByRole('button', { name: /^Life-size/ }));
    expect(mv.launched[0]!.getAttribute('src')).toMatch(/t-rex-fossil-ar\.glb$/);
  });

  it('uses the new Creature’s model after moving to another Creature page', async () => {
    vi.stubGlobal('IntersectionObserver', InView);
    const { rerender } = render(<ArLauncher creature={rex} environment={iPhone} />);
    await waitFor(() => expect(viewers()).toHaveLength(4));
    rerender(<ArLauncher creature={getCreature('stegosaurus')!} environment={iPhone} />);
    await waitFor(() => expect(viewers()).toHaveLength(2));
    await userEvent.click(screen.getByRole('button', { name: /^Life-size/ }));
    expect(mv.launched[0]!.getAttribute('src')).toMatch(/stegosaurus-life-ar\.glb$/);
  });

  it('explains kindly when the device cannot open AR', async () => {
    mv.canActivate = false;
    render(<ArLauncher creature={rex} environment={iPhone} />);
    await userEvent.click(screen.getByRole('button', { name: /^Life-size: see T\. rex in/ }));
    expect(await screen.findByText(/can’t open AR/, {}, { timeout: 3000 })).toBeInTheDocument();
  });

  it('explains kindly when AR fails to start, and goes back to the 3D viewer (AR16)', async () => {
    vi.stubGlobal('IntersectionObserver', InView);
    const stage = document.createElement('div');
    stage.dataset.testid = 'viewer-stage';
    stage.tabIndex = 0;
    const scrolled = vi.fn();
    stage.scrollIntoView = scrolled;
    document.body.append(stage);
    try {
      render(<ArLauncher creature={rex} environment={iPhone} />);
      await waitFor(() => expect(viewers()).toHaveLength(4));
      await userEvent.click(screen.getByRole('button', { name: /^Life-size: see T\. rex in/ }));
      // WebXR or Scene Viewer reports a failure (for example, the camera was not allowed).
      mv.launched[0]!.dispatchEvent(new CustomEvent('ar-status', { detail: { status: 'failed' } }));
      expect(await screen.findByText(/T\. rex is still waiting for you/)).toBeInTheDocument();
      expect(await screen.findByTestId('ar-failure-notice')).toHaveTextContent(
        'T. rex is here in the 3D viewer',
      );
      expect(document.activeElement).toBe(stage);
      expect(scrolled).toHaveBeenCalled();
      await userEvent.click(screen.getByRole('button', { name: 'OK' }));
      expect(screen.queryByTestId('ar-failure-notice')).toBeNull();
    } finally {
      stage.remove();
    }
  });

  it('treats a refused camera or a rejected launch as a failure (AR16)', async () => {
    vi.stubGlobal('IntersectionObserver', InView);
    mv.reject = true;
    render(<ArLauncher creature={rex} environment={iPhone} />);
    await waitFor(() => expect(viewers()).toHaveLength(4));
    await userEvent.click(screen.getByRole('button', { name: /^Life-size: see T\. rex in/ }));
    expect(await screen.findByText(/AR didn’t start this time/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Back to the 3D viewer' })).toBeVisible();
  });

  it('says how to take a photo with the platform’s own controls (AR11)', async () => {
    const { unmount } = render(<ArLauncher creature={rex} environment={iPhone} />);
    expect(await screen.findByText(/round white button/)).toHaveTextContent(
      'Dinoverse never sees or keeps them',
    );
    unmount();
    render(<ArLauncher creature={rex} environment={sceneViewerPhone} />);
    expect(await screen.findByText(/screenshot buttons/)).toBeInTheDocument();
  });
});

describe('AR intro cards (#88, AR10, AR15)', () => {
  beforeEach(() => setIntroSeen(false));
  afterEach(() => {
    mv.launched = [];
    speech.said = [];
    vi.unstubAllGlobals();
  });

  it('shows and reads the safe-play then hint card once, and the last tap opens AR', async () => {
    vi.stubGlobal('IntersectionObserver', InView);
    render(<ArLauncher creature={rex} environment={iPhone} />);
    await waitFor(() => expect(viewers()).toHaveLength(4));
    await userEvent.click(screen.getByRole('button', { name: /^Life-size: see T\. rex in/ }));

    const safety = screen.getByRole('complementary', { name: 'Play safe' });
    expect(safety).toHaveTextContent(
      'Ask a grown-up, check the space around you, and don’t walk backwards.',
    );
    expect(speech.said).toEqual([
      'Ask a grown-up, check the space around you, and don’t walk backwards.',
    ]);
    expect(within(safety).getByRole('button', { name: 'Read aloud' })).toBeVisible();
    expect(mv.launched).toHaveLength(0);
    expect(document.activeElement).toBe(within(safety).getByRole('heading'));

    await userEvent.click(within(safety).getByRole('button', { name: /^Next/ }));
    const hint = screen.getByRole('complementary', { name: 'A tip from Dino the guide' });
    expect(hint).toHaveTextContent('Point your camera at the floor and move slowly.');
    expect(hint).toHaveTextContent('🦕');
    expect(speech.said.at(-1)).toBe('Point your camera at the floor and move slowly.');
    expect(mv.launched).toHaveLength(0);

    await userEvent.click(within(hint).getByRole('button', { name: /I’m ready: open T\. rex/ }));
    expect(mv.launched).toHaveLength(1);
    expect(mv.launched[0]!.getAttribute('src')).toMatch(/t-rex-life-ar\.glb$/);
    expect(useSavedState.getState().settings.arIntroSeen).toBe(true);
    expect(screen.queryByRole('complementary', { name: 'Play safe' })).toBeNull();

    // Shown once: the next tap opens AR straight away.
    await userEvent.click(screen.getByRole('button', { name: /^Life-size: see T\. rex in/ }));
    expect(mv.launched).toHaveLength(2);
  });

  it('can be closed with Not now, and shows again next time', async () => {
    render(<ArLauncher creature={rex} environment={iPhone} />);
    await userEvent.click(screen.getByRole('button', { name: /^Life-size: see T\. rex in/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(screen.queryByRole('complementary', { name: 'Play safe' })).toBeNull();
    expect(useSavedState.getState().settings.arIntroSeen).toBe(false);
    await userEvent.click(screen.getByRole('button', { name: /^Life-size: see T\. rex in/ }));
    expect(screen.getByRole('complementary', { name: 'Play safe' })).toBeVisible();
  });
});

describe('desktop QR-code handoff (#89, AR5)', () => {
  const desktop = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Chrome/140' };

  it('shows a QR code of this page’s address, path included', async () => {
    window.history.replaceState(null, '', '/creatures/tyrannosaurus-rex');
    render(<ArLauncher creature={rex} environment={desktop} />);
    const button = await screen.findByRole('button', {
      name: 'Scan to see it in your room',
    });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByTestId('ar-qr')).toBeNull();
    await userEvent.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    const qr = screen.getByRole('img', { name: /QR code that opens T\. rex’s page/ });
    const url = window.location.href;
    expect(url).toMatch(/\/creatures\/tyrannosaurus-rex$/);
    expect(qr).toHaveAttribute('data-url', url);
    // The drawn code is exactly the one uqr encodes for this page's address.
    expect(qr.querySelector('path')!.getAttribute('d')).toBe(qrPath(url).path);
    expect(screen.getByText(/holds only this page’s address/)).toBeInTheDocument();
  });

  it('gives a phone or tablet without AR a kind note instead of a QR code', async () => {
    const firefoxAndroid = { userAgent: 'Mozilla/5.0 (Android 14; Mobile; rv:140.0) Firefox/140' };
    render(<ArLauncher creature={rex} environment={firefoxAndroid} />);
    expect(screen.getByTestId('ar-unavailable')).toHaveTextContent(
      'you can still spin T. rex round in the 3D viewer',
    );
    expect(screen.queryByRole('button', { name: 'Scan to see it in your room' })).toBeNull();
  });
});

describe('sizeSentence (AR14)', () => {
  it('reads like the PRD example', () => {
    expect(sizeSentence(rex, 'T. rex')).toBe('T. rex is about 12 m long, as long as 3 cars.');
    expect(sizeSentence({ size: { ...rex.size, lengthM: 1.8 } }, 'Velociraptor')).toBe(
      'Velociraptor is about 2 m long, shorter than a car.',
    );
  });
});
