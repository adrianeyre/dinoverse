/**
 * The photographic habitats the 3D viewer can show a Creature in. Each is a CC0 360° panorama
 * from Poly Haven (credited in credits.json), self-hosted like every other asset (ADR 0004).
 * They are photos of real places today, chosen to look like where each Creature lived, so the
 * viewer says that the plants have changed since.
 */
import type { HABITATS } from './constants';

export type HabitatId = (typeof HABITATS)[number];

export interface Habitat {
  id: HabitatId;
  /** Shown on the Habitat button's caption, for example "Conifer forest". */
  name: string;
  /** One kid-friendly sentence about the place. */
  description: string;
  /** 4096 × 2048 panorama, under public/. */
  file: string;
  /** 2048 × 1024 panorama for phones and slow devices (§10.4). */
  lightFile: string;
  /** Id of the Credit in credits.json. */
  credit: string;
  /**
   * How high above the ground the panorama was taken, in multiples of the Creature's size, for
   * projecting its ground under the model. Lower values make the ground look closer.
   */
  cameraHeight: number;
  /** Turns the panorama round (radians) so the best view sits behind the starting camera. */
  rotation: number;
}

const files = (id: HabitatId) => ({
  file: `images/habitats/${id}-4k.jpg`,
  lightFile: `images/habitats/${id}-2k.jpg`,
});

export const HABITAT_LIST: Habitat[] = [
  {
    id: 'desert',
    name: 'Rocky desert',
    description: 'Dry, rocky and dusty, with tough little bushes and very little rain.',
    ...files('desert'),
    credit: 'polyhaven-rogland_sunset',
    cameraHeight: 0.5,
    rotation: 0,
  },
  {
    id: 'scrubland',
    name: 'Dry scrubland',
    description: 'Warm, open country with low bushes, where rivers came and went with the seasons.',
    ...files('scrubland'),
    credit: 'polyhaven-fouriesburg_mountain_midday',
    cameraHeight: 0.5,
    rotation: 0,
  },
  {
    id: 'forest',
    name: 'Conifer forest',
    description: 'Tall trees with needles and cones, like the pines and redwoods we have today.',
    ...files('forest'),
    credit: 'polyhaven-forest_slope',
    cameraHeight: 0.5,
    rotation: 0,
  },
  {
    id: 'wetland',
    name: 'Forest stream',
    description: 'Damp and shady, with streams, waterfalls, mosses and tall conifers.',
    ...files('wetland'),
    credit: 'polyhaven-xanderklinge',
    cameraHeight: 0.5,
    rotation: 0,
  },
  {
    id: 'lakeside',
    name: 'Lakes and rivers',
    description: 'Wide rivers and lakes full of fish, with sandy, rocky shores.',
    ...files('lakeside'),
    credit: 'polyhaven-lakeside',
    cameraHeight: 0.5,
    rotation: 0,
  },
  {
    id: 'coast',
    name: 'Rocky coast',
    description: 'Windy cliffs and rocks beside a warm, shallow sea.',
    ...files('coast'),
    credit: 'polyhaven-cape_hill',
    cameraHeight: 0.5,
    rotation: 0,
  },
];

export const getHabitat = (id: string | null | undefined) =>
  HABITAT_LIST.find((habitat) => habitat.id === id);
