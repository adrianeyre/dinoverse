/** Which Creatures belong to which region, from each Creature's `regions` list. */
import type { Creature, Region } from '../../data/schema';

export interface RegionCreatures {
  region: Region;
  creatures: Creature[];
}

/** Every region, in regions.json order, with the Creatures whose fossils were found there. */
export function creaturesByRegion(creatures: Creature[], regions: Region[]): RegionCreatures[] {
  return regions.map((region) => ({
    region,
    creatures: creatures.filter((creature) => creature.regions.includes(region.name)),
  }));
}

/** "1 Creature", "8 Creatures", or "no Creatures yet". */
export function creatureCount(count: number): string {
  if (count === 0) return 'no Creatures yet';
  return `${count} ${count === 1 ? 'Creature' : 'Creatures'}`;
}
