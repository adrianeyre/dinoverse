import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { useSavedState } from '../../lib/storage/store';
import { creatures } from '../../data';
import { aliveAt } from './timeline';
import { TimelinePage } from './TimelinePage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <TimelinePage />
    </MemoryRouter>,
  );

const scrubber = () => screen.getByRole('slider', { name: 'Travel through time' });
const scrubTo = (mya: number) => fireEvent.change(scrubber(), { target: { value: String(-mya) } });
const aliveList = () => screen.getByRole('list', { name: /Creatures alive/ });

afterEach(() => useSavedState.getState().resetAll());

describe('TimelinePage', () => {
  it('scrubbing to 150 million years ago shows Jurassic Creatures and not T. rex', () => {
    renderPage();
    scrubTo(150);
    expect(scrubber()).toHaveAttribute('aria-valuetext', '150 million years ago, Late Jurassic');
    const list = aliveList();
    expect(within(list).getByRole('link', { name: /Stegosaurus/ })).toHaveAttribute(
      'href',
      '/creatures/stegosaurus',
    );
    expect(within(list).queryByRole('link', { name: /T\. rex/ })).not.toBeInTheDocument();

    scrubTo(67);
    expect(within(aliveList()).getByRole('link', { name: /T\. rex/ })).toHaveAttribute(
      'href',
      '/creatures/tyrannosaurus-rex',
    );
    expect(
      within(aliveList()).queryByRole('link', { name: /Stegosaurus/ }),
    ).not.toBeInTheDocument();
  });

  it('says kindly when nobody lived at the chosen time', () => {
    renderPage();
    // The first whole million years on the scrubber when none of the roster was alive.
    const oldest = -Number(scrubber().getAttribute('min'));
    const youngest = -Number(scrubber().getAttribute('max'));
    const gap = Array.from({ length: oldest - youngest + 1 }, (_, i) => oldest - i).find(
      (mya) => aliveAt(creatures, mya).length === 0,
    );
    expect(gap).toBeDefined();
    scrubTo(gap!);
    expect(
      screen.getByText(/None of our Creatures lived at exactly this time/),
    ).toBeInTheDocument();
  });

  it('limits the view to one period with the period filter', async () => {
    const user = userEvent.setup();
    renderPage();
    const jurassic = screen.getByRole('button', { name: /^Jurassic/ });
    await user.click(jurassic);
    expect(jurassic).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'false');
    expect(scrubber()).toHaveAttribute('min', '-201');
    expect(scrubber()).toHaveAttribute('max', '-145');
    expect(scrubber().getAttribute('aria-valuetext')).toMatch(/Jurassic/);

    await user.click(screen.getByRole('button', { name: /^Cretaceous/ }));
    expect(scrubber()).toHaveAttribute('min', '-145');
    expect(scrubber()).toHaveAttribute('max', '-66');
    expect(scrubber().getAttribute('aria-valuetext')).toMatch(/Cretaceous/);
  });

  it('says kindly when a period has no Creatures yet', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: /^Triassic/ }));
    const message = screen.queryByText(/No Triassic Creatures have joined the Dinoverse yet/);
    if (creatures.some((creature) => creature.period.endsWith('Triassic'))) {
      expect(message).not.toBeInTheDocument();
    } else {
      expect(message).toBeInTheDocument();
    }
  });

  it('tells the gentle extinction story at the end of the Cretaceous, in both Levels', async () => {
    const user = userEvent.setup();
    renderPage();
    expect(
      screen.queryByRole('heading', { name: /end of the dinosaur time/ }),
    ).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Go to the end of the Cretaceous' }));
    expect(scrubber()).toHaveAttribute('aria-valuetext', '66 million years ago, Late Cretaceous');
    expect(screen.getByRole('heading', { name: /end of the dinosaur time/ })).toBeInTheDocument();
    expect(screen.getByText(/every bird you see today is a living dinosaur/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Read aloud/ })).toBeInTheDocument();

    useSavedState.getState().updateSettings({ level: 'easy' });
    expect(await screen.findByText(/Birds are dinosaurs/)).toBeInTheDocument();
  });

  it('moves through time when the bar is dragged', () => {
    renderPage();
    const bar = screen.getByTestId('timeline-bar');
    bar.getBoundingClientRect = () =>
      ({ left: 0, width: 186, top: 0, height: 96, right: 186, bottom: 96 }) as DOMRect;
    fireEvent.pointerDown(bar, { clientX: 186, pointerId: 1 });
    expect(scrubber()).toHaveAttribute('aria-valuetext', '66 million years ago, Late Cretaceous');
    fireEvent.pointerMove(bar, { clientX: 102, pointerId: 1 });
    expect(scrubber()).toHaveAttribute('aria-valuetext', '150 million years ago, Late Jurassic');
    fireEvent.pointerUp(bar, { pointerId: 1 });
    fireEvent.pointerMove(bar, { clientX: 0, pointerId: 1 });
    expect(scrubber()).toHaveAttribute('aria-valuetext', '150 million years ago, Late Jurassic');
  });

  it('links to the fossil map', () => {
    renderPage();
    expect(screen.getByRole('link', { name: /Where were fossils found/ })).toHaveAttribute(
      'href',
      '/fossil-map',
    );
  });
});
