import { render, screen, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it } from 'vitest';
import { creatures } from '../../data';
import { useSavedState } from '../../lib/storage/store';
import { sameTimeAs } from './same-time';
import { SameTimePage } from './SameTimePage';

const renderAt = (id: string) =>
  render(
    <MemoryRouter initialEntries={[`/creatures/${id}/same-time`]}>
      <Routes>
        <Route path="/creatures/:id/same-time" element={<SameTimePage />} />
      </Routes>
    </MemoryRouter>,
  );

afterEach(() => useSavedState.getState().resetAll());

describe('SameTimePage', () => {
  it('shows the Creatures that lived at the same time as T. rex, linking to their pages', () => {
    renderAt('tyrannosaurus-rex');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Who lived at the same time as T. rex?' }),
    ).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Lived at the same time as T. rex' });
    expect(within(list).getByRole('link', { name: /Triceratops/ })).toHaveAttribute(
      'href',
      '/creatures/triceratops',
    );
    expect(within(list).queryByRole('link', { name: /Velociraptor/ })).not.toBeInTheDocument();
  });

  it('calls out the surprising gap between Stegosaurus and T. rex', () => {
    // From the Stegosaurus page: T. rex's page shows only its top three gaps, and ties are broken
    // by id, so a newer Jurassic Creature (Allosaurus) comes before Stegosaurus there.
    renderAt('stegosaurus');
    expect(
      screen.getByText('T. rex lived closer in time to us than to Stegosaurus!'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /T\. rex.*77 million years/ })).toHaveAttribute(
      'href',
      '/creatures/tyrannosaurus-rex',
    );
  });

  it('uses Easy wording at Easy Level', () => {
    useSavedState.getState().updateSettings({ level: 'easy' });
    renderAt('stegosaurus');
    expect(
      screen.getByText('T. rex lived closer in time to you than to Stegosaurus!'),
    ).toBeInTheDocument();
  });

  it('says kindly when no other Creature lived at the same time', () => {
    // With 200 Creatures spread over the timeline, nobody may be alone; then the list shows.
    const alone = creatures.find((creature) => sameTimeAs(creature, creatures).length === 0);
    renderAt(alone?.id ?? 'pteranodon');
    const message = screen.queryByText(/No other Creature in Dinoverse lived at the same time/);
    if (alone) expect(message).toBeInTheDocument();
    else expect(message).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /^(Never met|Surprising gaps)$/ }),
    ).toBeInTheDocument();
  });

  it('handles an unknown Creature', () => {
    renderAt('nope');
    expect(screen.getByRole('heading', { name: /can't find that Creature/ })).toBeInTheDocument();
  });
});
