/**
 * The themed rows of Creatures on the Home page. Each shelf is worked out from the data (never a
 * hand-picked list), so new Creatures appear on the right shelves by themselves, and each one
 * links to Browse with the matching filters, where the whole set can be seen.
 */
import type { LucideIcon } from 'lucide-react';
import { Beef, Building2, Feather, Rabbit, Star } from 'lucide-react';
import type { Creature } from '../data/schema';
import { habitatOf, sizeBandOf } from '../data/derived';
import { emptyFilters, filtersToParams, type BrowseFilters } from '../features/dinosaurs/filters';

export interface Shelf {
  id: string;
  title: string;
  /** One short line under the title: what the shelf has in common. */
  blurb: string;
  icon: LucideIcon;
  creatures: Creature[];
  /** Browse, filtered to this shelf's Creatures (or all of them, for Favourites). */
  seeAll: string;
}

/** The most a shelf shows; "See all" opens the rest on Browse. */
export const SHELF_LIMIT = 12;

const browse = (filters: Partial<BrowseFilters>) => {
  const query = filtersToParams({ ...emptyFilters, ...filters }).toString();
  return query ? `/browse?${query}` : '/browse';
};

const byLength = (a: Creature, b: Creature) => b.size.lengthM - a.size.lengthM;

export function homeShelves(all: Creature[]): Shelf[] {
  const shelves: Shelf[] = [
    {
      id: 'favourites',
      title: 'Famous favourites',
      blurb: 'The Creatures everybody wants to meet first.',
      icon: Star,
      // The headline stars (tagged "hero") lead, then the other favourites.
      creatures: all
        .filter((c) => c.tags?.includes('popular'))
        .sort((a, b) => Number(b.tags?.includes('hero')) - Number(a.tags?.includes('hero'))),
      seeAll: browse({}),
    },
    {
      id: 'giants',
      title: 'Gentle giants',
      blurb: 'Longer than a bus. Some were longer than three!',
      icon: Building2,
      creatures: all.filter((c) => sizeBandOf(c) === 'giant').sort(byLength),
      seeAll: browse({ sizes: ['giant'] }),
    },
    {
      id: 'meat-eaters',
      title: 'Mighty meat-eaters',
      blurb: 'Sharp teeth, strong jaws and big appetites.',
      icon: Beef,
      creatures: all.filter((c) => c.diet === 'carnivore').sort(byLength),
      seeAll: browse({ diets: ['carnivore'] }),
    },
    {
      id: 'flyers-swimmers',
      title: 'Flyers and swimmers',
      blurb: 'Reptiles of the sky and sea that lived alongside the dinosaurs.',
      icon: Feather,
      creatures: all.filter((c) => habitatOf(c) !== 'land'),
      seeAll: browse({ habitats: ['flying', 'swimming'] }),
    },
    {
      id: 'small',
      title: 'Small but speedy',
      blurb: 'Dinosaurs you could look in the eye.',
      icon: Rabbit,
      creatures: all.filter((c) => sizeBandOf(c) === 'small'),
      seeAll: browse({ sizes: ['small'] }),
    },
  ];
  // A shelf with too few Creatures to scroll would look broken, so it waits until there are more.
  return shelves
    .filter((shelf) => shelf.creatures.length >= 4)
    .map((shelf) => ({ ...shelf, creatures: shelf.creatures.slice(0, SHELF_LIMIT) }));
}
