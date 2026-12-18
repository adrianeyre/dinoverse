/** Browse search and filters (F5, F6). Pure, so combinations are easy to test. */
import type { Creature } from '../../data/schema';
import {
  eraOf,
  habitatOf,
  sizeBandOf,
  type Era,
  type Habitat,
  type SizeBand,
} from '../../data/derived';

export interface BrowseFilters {
  query: string;
  diets: Creature['diet'][];
  eras: Era[];
  sizes: SizeBand[];
  habitats: Habitat[];
  favouritesOnly: boolean;
}

export const emptyFilters: BrowseFilters = {
  query: '',
  diets: [],
  eras: [],
  sizes: [],
  habitats: [],
  favouritesOnly: false,
};

const normalise = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** True when the search text appears in the name or nickname ("rex" finds T. rex). */
export function matchesQuery(creature: Creature, query: string): boolean {
  const q = normalise(query);
  if (!q) return true;
  return [creature.name, creature.nickname ?? ''].some((text) => normalise(text).includes(q));
}

/**
 * Applies every filter. Within one filter (for example two diets) any choice may match; across
 * different filters all must match.
 */
export function filterCreatures(
  all: Creature[],
  filters: BrowseFilters,
  favourites: string[] = [],
): Creature[] {
  const within = <T>(chosen: T[], value: T | undefined) =>
    chosen.length === 0 || (value !== undefined && chosen.includes(value));
  return all.filter(
    (creature) =>
      matchesQuery(creature, filters.query) &&
      within(filters.diets, creature.diet) &&
      within(filters.eras, eraOf(creature)) &&
      within(filters.sizes, sizeBandOf(creature)) &&
      within(filters.habitats, habitatOf(creature)) &&
      (!filters.favouritesOnly || favourites.includes(creature.id)),
  );
}

export const hasActiveFilters = (filters: BrowseFilters) =>
  filters.query.trim() !== '' ||
  filters.diets.length > 0 ||
  filters.eras.length > 0 ||
  filters.sizes.length > 0 ||
  filters.habitats.length > 0 ||
  filters.favouritesOnly;

const list = (params: URLSearchParams, key: string) =>
  (params.get(key) ?? '').split(',').filter(Boolean);

/** Filters live in the URL so the Back button returns to the same results. */
export function filtersFromParams(params: URLSearchParams): BrowseFilters {
  return {
    query: params.get('q') ?? '',
    diets: list(params, 'diet') as BrowseFilters['diets'],
    eras: list(params, 'era') as Era[],
    sizes: list(params, 'size') as SizeBand[],
    habitats: list(params, 'moves') as Habitat[],
    favouritesOnly: params.get('favourites') === '1',
  };
}

export function filtersToParams(filters: BrowseFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query) params.set('q', filters.query);
  if (filters.diets.length) params.set('diet', filters.diets.join(','));
  if (filters.eras.length) params.set('era', filters.eras.join(','));
  if (filters.sizes.length) params.set('size', filters.sizes.join(','));
  if (filters.habitats.length) params.set('moves', filters.habitats.join(','));
  if (filters.favouritesOnly) params.set('favourites', '1');
  return params;
}
