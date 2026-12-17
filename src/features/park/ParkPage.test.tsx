import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { creatures } from '../../data';
import type { ParkPlacement } from '../../lib/storage/state';
import { useSavedState } from '../../lib/storage/store';
import { ZONES, zoneAt } from './park';
import { ParkPage } from './ParkPage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <ParkPage />
    </MemoryRouter>,
  );

const earn = (...ids: string[]) =>
  useSavedState.setState((state) => ({
    progress: { ...state.progress, stickers: ids.map((id) => ({ id, earned: '2026-12-14' })) },
  }));

const park = () => useSavedState.getState().progress.park;
const status = () => screen.getByRole('status');

afterEach(() => {
  useSavedState.getState().resetAll();
  vi.restoreAllMocks();
});

describe('ParkPage', () => {
  it('explains kindly how to earn Stickers when nothing is collected', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'My Dino Park' })).toBeInTheDocument();
    expect(screen.getByText(/meet a Creature and finish its Mini quiz/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Find a Creature/ })).toHaveAttribute(
      'href',
      '/browse',
    );
  });

  it('only offers Creatures whose Sticker has been earned', () => {
    earn('triceratops');
    renderPage();
    expect(screen.getByRole('button', { name: 'Triceratops' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'T. rex' })).not.toBeInTheDocument();
  });

  it('places a Creature by tapping it and then a zone, and saves it', async () => {
    earn('triceratops');
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Triceratops' }));
    await user.click(
      screen.getByRole('button', { name: 'Put Triceratops in the Herbivore meadow' }),
    );
    expect(park()).toHaveLength(1);
    expect(park()[0]).toMatchObject({ creatureId: 'triceratops' });
    expect(zoneAt(park()[0]!.x)).toBe('meadow');
    expect(status()).toHaveTextContent('Triceratops is in the Herbivore meadow!');
    expect(
      screen.getByRole('button', { name: 'Triceratops in the Herbivore meadow' }),
    ).toBeInTheDocument();
  });

  it('gently moves a carnivore put in the meadow into the enclosure, and says why', async () => {
    earn('tyrannosaurus-rex');
    useSavedState.getState().updateSettings({ level: 'easy' });
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'T. rex' }));
    await user.click(screen.getByRole('button', { name: 'Put T. rex in the Plant-eater meadow' }));
    expect(zoneAt(park()[0]!.x)).toBe('enclosure');
    expect(status()).toHaveTextContent('T. rex eats meat, so it lives behind the fence.');
  });

  it('places a Creature by dragging it into the scene', () => {
    earn('triceratops');
    renderPage();
    const scene = screen.getByTestId('park-scene');
    vi.spyOn(scene, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 400));
    const original = document.elementsFromPoint;
    document.elementsFromPoint = () => [scene];
    try {
      const item = screen.getByRole('button', { name: 'Triceratops' });
      fireEvent.pointerDown(item, { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
      fireEvent.pointerMove(item, { clientX: 120, clientY: 300, pointerId: 1 });
      fireEvent.pointerUp(item, { clientX: 120, clientY: 300, pointerId: 1 });
    } finally {
      document.elementsFromPoint = original;
    }
    expect(park()).toHaveLength(1);
    expect(park()[0]!.x).toBeCloseTo(0.2);
    expect(park()[0]!.y).toBeCloseTo(0.75);
  });

  it('moves a placed Creature with the arrow keys, stops it at the fence and removes it', async () => {
    earn('triceratops');
    useSavedState.getState().setPark([{ key: 'a', creatureId: 'triceratops', x: 0.45, y: 0.6 }]);
    renderPage();
    const user = userEvent.setup();
    const placed = screen.getByRole('button', { name: 'Triceratops in the Herbivore meadow' });
    placed.focus();
    await user.keyboard('{ArrowLeft}');
    expect(park()[0]!.x).toBeCloseTo(0.41);
    for (let i = 0; i < 5; i++) await user.keyboard('{ArrowRight}');
    expect(park()[0]!.x).toBeLessThan(ZONES.meadow.right);
    expect(status()).toHaveTextContent(/fence/);
    await user.keyboard('{Delete}');
    expect(park()).toEqual([]);
  });

  it('lets a placed Creature be chosen and taken out with a button', async () => {
    earn('triceratops');
    useSavedState.getState().setPark([{ key: 'a', creatureId: 'triceratops', x: 0.3, y: 0.6 }]);
    renderPage();
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Triceratops in the Herbivore meadow' }));
    await user.click(screen.getByRole('button', { name: /Take Triceratops out of the park/ }));
    expect(park()).toEqual([]);
  });

  it('says when the park is full', async () => {
    earn('triceratops');
    useSavedState.getState().setPark(
      Array.from({ length: 8 }, (_, i) => ({
        key: `k${i}`,
        creatureId: 'triceratops',
        x: 0.3,
        y: 0.6,
      })),
    );
    renderPage();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Triceratops' }));
    expect(status()).toHaveTextContent(/room for 8 Creatures/);
    expect(park()).toHaveLength(8);
  });

  it('does no per-frame work: 8 Creatures render and move without animation frames', () => {
    const raf = vi.spyOn(window, 'requestAnimationFrame');
    const ids = creatures.slice(0, 8).map((creature) => creature.id);
    earn(...ids);
    const placements: ParkPlacement[] = ids.map((creatureId, i) => ({
      key: `k${i}`,
      creatureId,
      x: i < 4 ? 0.1 + i * 0.1 : 0.7 + (i - 4) * 0.06,
      y: 0.5,
    }));
    const start = performance.now();
    act(() => useSavedState.getState().setPark(placements));
    renderPage();
    // Re-render the scene by moving every Creature, as a stand-in for a busy session.
    for (let round = 0; round < 10; round++) {
      act(() =>
        useSavedState
          .getState()
          .setPark(placements.map((p) => ({ ...p, y: 0.4 + (round % 5) * 0.1 }))),
      );
    }
    const elapsed = performance.now() - start;
    expect(screen.getByTestId('park-scene').querySelectorAll('[aria-pressed]')).toHaveLength(8);
    expect(raf).not.toHaveBeenCalled();
    // A generous bound for a slow CI machine; the real check is the tablet (docs/performance.md).
    expect(elapsed).toBeLessThan(2000);
  });
});
