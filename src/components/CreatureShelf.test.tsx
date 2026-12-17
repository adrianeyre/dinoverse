import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { Star } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { creatures } from '../data';
import { CreatureShelf } from './CreatureShelf';

const shelf = creatures.slice(0, 6);

const renderShelf = () =>
  render(
    <MemoryRouter>
      <CreatureShelf
        title="Famous favourites"
        blurb="The ones everybody wants to meet."
        icon={Star}
        creatures={shelf}
        seeAll="/browse?diet=carnivore"
        seeAllLabel="See all"
      />
    </MemoryRouter>,
  );

describe('CreatureShelf', () => {
  it('is a titled region with every Creature as a link, in order', () => {
    renderShelf();
    const region = screen.getByRole('region', { name: 'Famous favourites' });
    const list = within(region).getByRole('list', { name: 'Famous favourites' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(shelf.length);
    items.forEach((item, i) => {
      expect(
        within(item).getByRole('link', { name: new RegExp(shelf[i]!.nickname ?? shelf[i]!.name) }),
      ).toHaveAttribute('href', `/creatures/${shelf[i]!.id}`);
    });
  });

  it('has named scroll buttons, starting at the beginning, and a See all link to Browse', () => {
    renderShelf();
    expect(screen.getByRole('button', { name: 'Scroll Famous favourites back' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Scroll Famous favourites on' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See all' })).toHaveAttribute(
      'href',
      '/browse?diet=carnivore',
    );
  });
});
