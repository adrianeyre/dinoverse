/**
 * Reduced motion, high contrast and the dyslexia-friendly font (#99, PRD P2, §11.2, §11.3): they
 * follow the device until a grown-up chooses, and the CSS respects the value in use.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../app/routes';
import { useParentGate } from '../features/settings/parent-gate';
import { useSavedState } from '../lib/storage/store';

const fontLoads = vi.hoisted(() => ({ count: 0 }));
vi.mock('../app/dyslexia-font', () => ({
  loadDyslexiaFont: () => {
    fontLoads.count++;
    return Promise.resolve();
  },
}));

/** A fake device whose media queries can be switched on and off. */
function fakeDevice(initial: Record<string, boolean>) {
  const state = { ...initial };
  const listeners = new Map<string, Set<() => void>>();
  const original = window.matchMedia;
  window.matchMedia = (query: string) =>
    ({
      get matches() {
        return state[query] ?? false;
      },
      media: query,
      onchange: null,
      addEventListener: (_: string, callback: () => void) => {
        if (!listeners.has(query)) listeners.set(query, new Set());
        listeners.get(query)!.add(callback);
      },
      removeEventListener: (_: string, callback: () => void) =>
        listeners.get(query)?.delete(callback),
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }) as unknown as MediaQueryList;
  return {
    set(query: string, value: boolean) {
      state[query] = value;
      act(() => listeners.get(query)?.forEach((callback) => callback()));
    },
    restore: () => {
      window.matchMedia = original;
    },
  };
}

const MOTION = '(prefers-reduced-motion: reduce)';
const CONTRAST = '(prefers-contrast: more)';
const root = document.documentElement;

const renderAt = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

let device: ReturnType<typeof fakeDevice> | undefined;
beforeEach(() => {
  fontLoads.count = 0;
});
afterEach(() => {
  device?.restore();
  device = undefined;
  useSavedState.getState().resetAll();
  useParentGate.getState().lock();
});

describe('following the device (P2)', () => {
  it('turns on reduced motion and high contrast when the device asks', () => {
    device = fakeDevice({ [MOTION]: true, [CONTRAST]: true });
    renderAt('/');
    expect(root.dataset.reducedMotion).toBe('true');
    expect(root.dataset.contrast).toBe('high');
  });

  it('stays off when the device does not ask', () => {
    device = fakeDevice({});
    renderAt('/');
    expect(root.dataset.reducedMotion).toBe('false');
    expect(root.dataset.contrast).toBeUndefined();
  });

  it('updates when the device setting changes while Dinoverse is open', () => {
    device = fakeDevice({});
    renderAt('/');
    device.set(MOTION, true);
    device.set(CONTRAST, true);
    expect(root.dataset.reducedMotion).toBe('true');
    expect(root.dataset.contrast).toBe('high');
  });

  it('lets a grown-up’s choice win over the device, either way', () => {
    device = fakeDevice({ [MOTION]: true, [CONTRAST]: false });
    useSavedState.getState().updateSettings({ reducedMotion: false, highContrast: true });
    renderAt('/');
    expect(root.dataset.reducedMotion).toBe('false');
    expect(root.dataset.contrast).toBe('high');
  });
});

describe('Seeing and moving settings', () => {
  beforeEach(() => useParentGate.getState().unlock());

  it('shows the device value until changed, then offers to follow the device again', async () => {
    device = fakeDevice({ [MOTION]: true });
    renderAt('/settings');
    const motion = screen.getByRole('switch', { name: /Less movement/ });
    expect(motion).toBeChecked();
    expect(motion).toHaveAccessibleDescription(/Following this device \(on\)/);

    await userEvent.click(motion);
    expect(motion).not.toBeChecked();
    expect(useSavedState.getState().settings.reducedMotion).toBe(false);
    expect(root.dataset.reducedMotion).toBe('false');

    await userEvent.click(screen.getByRole('button', { name: 'Use the device setting' }));
    expect(useSavedState.getState().settings.reducedMotion).toBeNull();
    expect(motion).toBeChecked();
  });

  it('switches on the dyslexia-friendly font everywhere, loading it only then', async () => {
    renderAt('/settings');
    expect(root.dataset.font).toBeUndefined();
    expect(fontLoads.count).toBe(0);
    await userEvent.click(screen.getByRole('switch', { name: /Dyslexia-friendly letters/ }));
    expect(useSavedState.getState().settings.dyslexiaFont).toBe(true);
    expect(root.dataset.font).toBe('dyslexic');
    expect(fontLoads.count).toBeGreaterThan(0);
    await userEvent.click(screen.getByRole('switch', { name: /Dyslexia-friendly letters/ }));
    expect(root.dataset.font).toBeUndefined();
  });
});

describe('the stylesheets respect the value in use', () => {
  const tokens = readFileSync(resolve('src/styles/tokens.css'), 'utf8');
  const base = readFileSync(resolve('src/styles/base.css'), 'utf8');

  it('switches the body font to OpenDyslexic under data-font="dyslexic"', () => {
    expect(tokens).toMatch(/:root\[data-font='dyslexic'\] {\s*--font-body: 'OpenDyslexic'/);
    expect(base).toMatch(/font-family: var\(--font-body\)/);
  });

  it('stops animations under data-reduced-motion="true"', () => {
    expect(tokens).toMatch(/:root\[data-reduced-motion='true'\] {\s*--motion-fast: 0ms;/);
    expect(base).toMatch(
      /:root\[data-reduced-motion='true'\] \*,[^{]*{\s*animation-duration: 0\.01ms !important;/,
    );
  });

  it('lets a grown-up switch animations back on, even when the device asks for less', () => {
    // Every prefers-reduced-motion rule steps aside once data-reduced-motion="false" is set.
    const css = [tokens, base, readFileSync(resolve('src/styles/print.css'), 'utf8')];
    for (const sheet of css) {
      for (const [, body] of sheet.matchAll(
        /@media \(prefers-reduced-motion: reduce\) {([^]*?)\n}/g,
      )) {
        for (const selector of body!.matchAll(/^\s*([^\s{][^{]*){/gm)) {
          expect(selector[1]).toContain(":not([data-reduced-motion='false'])");
        }
      }
    }
  });

  it('has a high-contrast colour set', () => {
    expect(tokens).toMatch(/:root\[data-contrast='high'\] {\s*--color-bg: #000000;/);
  });
});
