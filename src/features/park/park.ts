/**
 * My Dino Park rules (#79, PRD §8.6 G9). The scene is split by a fence: plant-eaters live in the
 * meadow on the left, meat-eaters (fish is meat too) in the enclosure on the right, and
 * omnivores may live in either. The rules come from each Creature's `diet`, never from a list
 * of Creatures.
 *
 * Positions are fractions (0–1) of the scene, as in saved state (`ParkPlacement`). `x` is the
 * middle of the Creature and `y` is where its feet touch the ground.
 */
import type { Creature } from '../../data/schema';
import type { Level, ParkPlacement } from '../../lib/storage/state';
import { SAVED_STATE_LIMITS } from '../../lib/storage/state';

export type ParkZone = 'meadow' | 'enclosure';
export type ZoneRule = ParkZone | 'either';
type Diet = Creature['diet'];

export const MAX_IN_PARK = SAVED_STATE_LIMITS.parkPlacements;

/** Each zone's left and right edges. The gap between them is the fence. */
export const ZONES: Record<ParkZone, { left: number; right: number }> = {
  meadow: { left: 0, right: 0.56 },
  enclosure: { left: 0.64, right: 1 },
};

/** Half a Creature's width, so a Creature never pokes through the fence or off the edge. */
export const HALF_WIDTH = 0.07;
/** The ground runs from just under the sky to just above the bottom edge. */
export const GROUND = { top: 0.36, bottom: 0.94 };

export const ZONE_LABELS: Record<ParkZone, { easy: string; expert: string }> = {
  meadow: { easy: 'Plant-eater meadow', expert: 'Herbivore meadow' },
  enclosure: { easy: 'Meat-eater enclosure', expert: 'Carnivore enclosure' },
};

export const zoneLabel = (zone: ParkZone, level: Level) => ZONE_LABELS[zone][level];

/** Where a Creature with this diet may live. */
export function zoneRuleFor(diet: Diet): ZoneRule {
  switch (diet) {
    case 'herbivore':
      return 'meadow';
    case 'carnivore':
    case 'piscivore':
      return 'enclosure';
    case 'omnivore':
      return 'either';
  }
}

/** The zone at this x, or 'fence' in between. */
export function zoneAt(x: number): ParkZone | 'fence' {
  if (x < ZONES.meadow.right) return 'meadow';
  if (x >= ZONES.enclosure.left) return 'enclosure';
  return 'fence';
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Keeps a point inside a zone's ground. */
export function clampToZone(zone: ParkZone, x: number, y: number) {
  const { left, right } = ZONES[zone];
  return {
    x: clamp(x, left + HALF_WIDTH, right - HALF_WIDTH),
    y: clamp(y, GROUND.top, GROUND.bottom),
  };
}

export interface Settled {
  x: number;
  y: number;
  zone: ParkZone;
  /**
   * True when the child asked for a zone this Creature cannot live in, so it was moved to its
   * own zone instead (and the page explains why).
   */
  refused: boolean;
}

/**
 * Where a Creature ends up when the child puts it at (x, y). A Creature dropped in the wrong
 * zone is gently moved to its own zone; one dropped on the fence goes to the nearest zone it
 * may live in.
 */
export function settle(diet: Diet, x: number, y: number): Settled {
  const rule = zoneRuleFor(diet);
  const dropped = zoneAt(x);
  const middle = (ZONES.meadow.right + ZONES.enclosure.left) / 2;
  const nearest: ParkZone = dropped === 'fence' ? (x < middle ? 'meadow' : 'enclosure') : dropped;
  const zone = rule === 'either' ? nearest : rule;
  return { ...clampToZone(zone, x, y), zone, refused: dropped !== 'fence' && dropped !== zone };
}

/**
 * A free spot in a zone for a Creature placed by tapping (or the keyboard): the spot on a small
 * grid that is furthest from every Creature already in the park.
 */
export function freeSpot(zone: ParkZone, placements: Pick<ParkPlacement, 'x' | 'y'>[]) {
  const { left, right } = ZONES[zone];
  const columns = 3;
  const rows = 3;
  const spots: { x: number; y: number }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      spots.push({
        x: left + HALF_WIDTH + ((right - left - 2 * HALF_WIDTH) * (column + 0.5)) / columns,
        y: GROUND.top + ((GROUND.bottom - GROUND.top) * (row + 0.5)) / rows,
      });
    }
  }
  // Stretch y so the distance is in roughly the same units as x on a 3:2 scene.
  const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, (a.y - b.y) / 1.5);
  let best = spots[0]!;
  let bestScore = -1;
  for (const spot of spots) {
    const score = Math.min(Infinity, ...placements.map((placement) => distance(spot, placement)));
    if (score > bestScore) {
      best = spot;
      bestScore = score;
    }
  }
  return best;
}

/** One keyboard step. */
export const STEP = 0.04;

/**
 * Moves a placed Creature by (dx, dy) without leaving its zone. `blocked` says what stopped it:
 * the fence, the edge of the scene, or nothing.
 */
export function nudge(placement: ParkPlacement, dx: number, dy: number) {
  const zone: ParkZone = zoneAt(placement.x) === 'enclosure' ? 'enclosure' : 'meadow';
  const wanted = { x: placement.x + dx, y: placement.y + dy };
  const next = clampToZone(zone, wanted.x, wanted.y);
  const stoppedX = Math.abs(next.x - wanted.x) > 1e-9;
  const stoppedY = Math.abs(next.y - wanted.y) > 1e-9;
  const towardsFence = zone === 'meadow' ? dx > 0 : dx < 0;
  const blocked: 'fence' | 'edge' | null =
    stoppedX && towardsFence ? 'fence' : stoppedX || stoppedY ? 'edge' : null;
  return { placement: { ...placement, ...next }, zone, blocked };
}

/** A key not used by any placement, so the same Creature can be placed more than once. */
export function newKey(creatureId: string, placements: Pick<ParkPlacement, 'key'>[]) {
  const used = new Set(placements.map((placement) => placement.key));
  let n = 1;
  while (used.has(`${creatureId}-${n}`)) n += 1;
  return `${creatureId}-${n}`;
}

/** Back to front, so Creatures lower in the scene are drawn in front. */
export const drawOrder = <T extends Pick<ParkPlacement, 'y' | 'key'>>(placements: T[]) =>
  [...placements].sort((a, b) => a.y - b.y || a.key.localeCompare(b.key));

type Named = Pick<Creature, 'name' | 'nickname' | 'diet'>;
const nameOf = (creature: Named) => creature.nickname ?? creature.name;

/** The kind words said when a Creature lands in the park. */
export function placedMessage(creature: Named, settled: Settled, level: Level): string {
  const name = nameOf(creature);
  const where = zoneLabel(settled.zone, level);
  if (!settled.refused) {
    if (creature.diet === 'omnivore') {
      return level === 'easy'
        ? `${name} eats plants and meat, so it can live in either place. It is in the ${where}.`
        : `${name} is an omnivore, so it can live in the meadow or the enclosure. It is in the ${where}.`;
    }
    return `${name} is in the ${where}!`;
  }
  switch (creature.diet) {
    case 'herbivore':
      return level === 'easy'
        ? `${name} eats plants, so it lives in the meadow with the herd. It is safer away from the meat-eaters.`
        : `${name} is a herbivore, so it lives in the meadow with the herd, safe from the meat-eaters.`;
    case 'piscivore':
      return level === 'easy'
        ? `${name} ate fish, and fish is meat too. So it lives behind the fence, by the lake.`
        : `${name} was a fish-eater (piscivore), so it lives in the enclosure by the lake. The fence keeps the plant-eaters safe.`;
    default:
      return level === 'easy'
        ? `${name} eats meat, so it lives behind the fence. That keeps the plant-eaters safe.`
        : `${name} is a carnivore, so it lives in the enclosure. The fence keeps the plant-eater herd safe.`;
  }
}

/** Said when the fence or the edge stops a Creature moving with the arrow keys. */
export function blockedMessage(
  creature: Named,
  zone: ParkZone,
  blocked: 'fence' | 'edge',
  level: Level,
): string {
  const name = nameOf(creature);
  if (blocked === 'edge') return `${name} has reached the edge of the park.`;
  if (zoneRuleFor(creature.diet) === 'either') {
    return `${name} can live on either side of the fence. Tap the other side to move it there.`;
  }
  return level === 'easy'
    ? `The fence keeps ${name} in the ${zoneLabel(zone, level)}.`
    : `${name} stays in the ${zoneLabel(zone, level)}: the fence keeps meat-eaters and plant-eaters apart.`;
}
