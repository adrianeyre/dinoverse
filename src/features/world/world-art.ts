/**
 * The Dinoverse world maps (Home #70, fossil map #72): the real continents, from Natural Earth,
 * generated into ./world-shapes.ts by scripts/make-world-map.ts. Everything is inline SVG, so
 * nothing is fetched from elsewhere (§13, ADR 0004).
 */
import { regions } from '../../data';
import type { AmbientId } from './ambient-loops';
import { CONTINENT_PATHS, WORLD_VIEWBOX } from './world-shapes';

export { WORLD_VIEWBOX };

export interface RegionArt {
  /** SVG path of the continent, in WORLD_VIEWBOX units. */
  path: string;
  /**
   * The continent's own colour, shared by its countries on the map and its swatch in RegionList,
   * so the list works as the map's key. Each one is clearly different from its neighbours and
   * from the sea. High-contrast mode swaps it for a plain dark fill in CSS.
   */
  fill: string;
  /**
   * The soft ambient loop played while this region is explored, when the grown-up has switched
   * ambience on (A2). See ./ambient-loops.ts and `useAmbientSound` in ./ambient.ts.
   */
  ambient?: AmbientId;
}

/** Art for each region, keyed by the region's id in regions.json. */
export const REGION_ART: Record<string, RegionArt> = {
  'north-america': {
    path: CONTINENT_PATHS['north-america']!,
    fill: '#9fd17f',
    ambient: 'forest',
  },
  'south-america': {
    path: CONTINENT_PATHS['south-america']!,
    fill: '#f5a85e',
    ambient: 'jungle',
  },
  europe: {
    path: CONTINENT_PATHS['europe']!,
    fill: '#b9a1e0',
    ambient: 'coast',
  },
  africa: {
    path: CONTINENT_PATHS['africa']!,
    fill: '#f2d361',
    ambient: 'river',
  },
  asia: {
    path: CONTINENT_PATHS['asia']!,
    fill: '#ef8f84',
    ambient: 'desert',
  },
  australia: {
    path: CONTINENT_PATHS['australia']!,
    fill: '#5fc0ad',
    ambient: 'coast',
  },
  antarctica: {
    path: CONTINENT_PATHS['antarctica']!,
    fill: '#eef3f6',
    ambient: 'wind',
  },
};

/** The art for a region, looked up by the name Creatures use (for example "North America"). */
export function artFor(name: string): RegionArt | undefined {
  const region = regions.find((candidate) => candidate.name === name);
  return region ? REGION_ART[region.id] : undefined;
}
