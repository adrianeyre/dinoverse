/**
 * Where the setting's props (trees, ferns, cacti, rocks, ice) stand (V-M4). Pure and seeded, and
 * every prop is placed on the generated surface, never floating or inside the Volcano's slopes.
 */
import type { VolcanoSetting } from '../../data/volcano-params';
import type { LavaChannel } from './channels';
import { SEA_LEVEL, WORLD_HALF_SIZE, steepness, type VolcanoField } from './generator';
import { seededRandom, subSeed } from './noise';

export const PROP_KINDS = [
  'palm-tree',
  'jungle-tree',
  'fern',
  'cactus',
  'desert-rock',
  'pine-snow',
  'ice-rock',
] as const;
export type PropKind = (typeof PROP_KINDS)[number];

/** The props for each setting, with how many of each and how big (in scene units). */
export const SETTING_PROPS: Record<
  VolcanoSetting,
  { kind: PropKind; count: number; size: [number, number] }[]
> = {
  island: [
    { kind: 'palm-tree', count: 26, size: [1.6, 2.4] },
    { kind: 'desert-rock', count: 8, size: [0.6, 1.2] },
  ],
  jungle: [
    { kind: 'jungle-tree', count: 34, size: [2, 3.2] },
    { kind: 'fern', count: 40, size: [0.35, 0.6] },
  ],
  desert: [
    { kind: 'cactus', count: 22, size: [1, 1.8] },
    { kind: 'desert-rock', count: 18, size: [0.6, 1.6] },
  ],
  icy: [
    { kind: 'pine-snow', count: 30, size: [1.6, 2.6] },
    { kind: 'ice-rock', count: 14, size: [0.7, 1.5] },
  ],
};

/** The prop files a setting needs, so only those are loaded. */
export const propKindsFor = (setting: VolcanoSetting): PropKind[] => [
  ...new Set(SETTING_PROPS[setting].map((entry) => entry.kind)),
];

export interface PropPlacement {
  kind: PropKind;
  x: number;
  /** The surface height under the prop. */
  y: number;
  z: number;
  /** Turn about the vertical, in radians. */
  rotation: number;
  scale: number;
}

/** Props only stand where the ground is gentler than this (about 22°). */
export const MAX_PROP_STEEPNESS = 0.4;

/** Scatters a setting's props on gentle ground around the Volcano, clear of lava and the sea. */
export function layoutProps(
  field: VolcanoField,
  setting: VolcanoSetting,
  channels: LavaChannel[],
  seed: number,
): PropPlacement[] {
  const random = seededRandom(subSeed(seed, `props-${setting}`));
  const placed: PropPlacement[] = [];
  const lavaPoints = channels.flatMap((channel) =>
    channel.points.filter((_, i) => i % 3 === 0).map(([x, , z]) => ({ x, z, r: channel.width })),
  );
  const inner = field.baseRadius * 0.7;
  const outer = WORLD_HALF_SIZE * 0.92;

  for (const { kind, count, size } of SETTING_PROPS[setting]) {
    let made = 0;
    for (let attempt = 0; attempt < count * 25 && made < count; attempt++) {
      const angle = random() * Math.PI * 2;
      // Denser near the Volcano, where the camera looks.
      const distance = inner + (outer - inner) * random() ** 1.6;
      const x = Math.cos(angle) * distance * (1 + field.stretch * 0.5);
      const z = Math.sin(angle) * distance;
      if (Math.abs(x) > outer || Math.abs(z) > outer) continue;
      const y = field.heightAt(x, z);
      if (steepness(field, x, z) > MAX_PROP_STEEPNESS) continue;
      if (field.slopeFraction(x, z) < 0.75) continue;
      if (setting === 'island' && y < SEA_LEVEL + 0.25) continue;
      if (setting === 'island' && kind === 'palm-tree' && y > SEA_LEVEL + 6) continue;
      const scale = size[0] + (size[1] - size[0]) * random();
      if (lavaPoints.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + scale)) continue;
      if (placed.some((p) => Math.hypot(p.x - x, p.z - z) < (p.scale + scale) * 0.45)) continue;
      placed.push({ kind, x, y, z, rotation: random() * Math.PI * 2, scale });
      made++;
    }
  }
  return placed;
}

/** Where the scale silhouette stands: on gentle ground at the Volcano's foot, facing the camera. */
export function silhouetteSpot(field: VolcanoField): { x: number; y: number; z: number } {
  // The camera starts out on the +x, +z side; stand just in front of the foot on that side.
  for (let t = 1.05; t < 1.6; t += 0.05) {
    const distance = field.baseRadius * t;
    const x = Math.cos(Math.PI / 4) * distance * (1 + field.stretch * 0.5);
    const z = Math.sin(Math.PI / 4) * distance;
    if (steepness(field, x, z) < MAX_PROP_STEEPNESS && field.heightAt(x, z) > SEA_LEVEL + 0.2) {
      return { x, y: field.heightAt(x, z), z };
    }
  }
  const x = field.baseRadius * 0.8;
  return { x, y: field.heightAt(x, x), z: x };
}
