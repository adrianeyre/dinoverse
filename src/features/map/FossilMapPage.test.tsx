import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { creatures } from '../../data';
import { FossilMapPage } from './FossilMapPage';

const renderPage = () =>
  render(
    <MemoryRouter>
      <FossilMapPage />
    </MemoryRouter>,
  );

const countIn = (region: string) => creatures.filter((c) => c.regions.includes(region)).length;

describe('FossilMapPage', () => {
  it('draws the map locally, with a focusable marker for each region with fossils', () => {
    const { container } = renderPage();
    expect(container.querySelector('svg')).toBeInTheDocument();
    expect(container.querySelector('img[src^="http"], image, iframe')).toBeNull();
    const markers = within(screen.getByRole('list', { name: 'Fossil sites' })).getAllByRole(
      'button',
    );
    const withFossils = new Set(creatures.flatMap((c) => c.regions));
    expect(markers).toHaveLength(withFossils.size);
    expect(
      screen.getByRole('button', {
        name: `North America: fossils of ${countIn('North America')} Creatures`,
      }),
    ).toBeInTheDocument();
  });

  it('lists the Creatures found at a marker, linking to their pages', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(screen.getByRole('button', { name: /^Africa: fossils of/ }));
    const list = screen.getByRole('list', { name: 'Fossils found in Africa' });
    for (const creature of creatures.filter((c) => c.regions.includes('Africa'))) {
      expect(
        within(list).getByRole('link', { name: new RegExp(creature.nickname ?? creature.name) }),
      ).toHaveAttribute('href', `/creatures/${creature.id}`);
    }
    expect(within(list).queryByRole('link', { name: /T\. rex/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Back to the map/ }));
    expect(screen.queryByRole('heading', { name: /Fossils found in/ })).not.toBeInTheDocument();
  });

  it('opens a marker with the keyboard', async () => {
    const user = userEvent.setup();
    renderPage();
    screen.getByRole('button', { name: /^Asia: fossils of/ }).focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('heading', { name: 'Fossils found in Asia' })).toHaveFocus();
  });

  it('links to the timeline', () => {
    renderPage();
    expect(screen.getByRole('link', { name: /See the timeline/ })).toHaveAttribute(
      'href',
      '/timeline',
    );
  });
});
