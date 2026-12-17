import { describe, expect, it } from 'vitest';
import { creatures } from '../data';
import { habitatOf, sizeBandOf } from '../data/derived';
import { homeShelves, SHELF_LIMIT } from './home-shelves';

describe('homeShelves', () => {
  const shelves = homeShelves(creatures);

  it('offers several themed shelves, each with enough Creatures to scroll and no more than the limit', () => {
    expect(shelves.length).toBeGreaterThanOrEqual(3);
    for (const shelf of shelves) {
      expect(shelf.creatures.length).toBeGreaterThanOrEqual(4);
      expect(shelf.creatures.length).toBeLessThanOrEqual(SHELF_LIMIT);
      expect(new Set(shelf.creatures.map((c) => c.id)).size).toBe(shelf.creatures.length);
    }
  });

  it('puts only matching Creatures on each shelf, biggest first where size is the point', () => {
    const giants = shelves.find((shelf) => shelf.id === 'giants');
    if (giants) {
      expect(giants.creatures.every((c) => sizeBandOf(c) === 'giant')).toBe(true);
      const lengths = giants.creatures.map((c) => c.size.lengthM);
      expect(lengths).toEqual([...lengths].sort((a, b) => b - a));
    }
    const meat = shelves.find((shelf) => shelf.id === 'meat-eaters');
    expect(meat?.creatures.every((c) => c.diet === 'carnivore')).toBe(true);
    const flyers = shelves.find((shelf) => shelf.id === 'flyers-swimmers');
    if (flyers) expect(flyers.creatures.every((c) => habitatOf(c) !== 'land')).toBe(true);
  });

  it('links each shelf to Browse with the same filters', () => {
    const byId = Object.fromEntries(shelves.map((shelf) => [shelf.id, shelf.seeAll]));
    expect(byId['meat-eaters']).toBe('/browse?diet=carnivore');
    if (byId.giants) expect(byId.giants).toBe('/browse?size=giant');
    if (byId['flyers-swimmers'])
      expect(byId['flyers-swimmers']).toBe('/browse?moves=flying%2Cswimming');
  });

  it('hides a shelf that would have fewer than four Creatures', () => {
    expect(homeShelves(creatures.slice(0, 2))).toEqual([]);
  });
});
