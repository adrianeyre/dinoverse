/**
 * Lava channels (V-M3, ADR 0008): paths traced downhill over the generated surface from every
 * vent. Pure and deterministic, so the same Volcano always has the same channels.
 */
import type { VolcanoParams } from '../../data/volcano-params';
import { WORLD_HALF_SIZE, type VolcanoField } from './generator';
import { seededRandom, subSeed } from './noise';

export interface LavaChannel {
  /** Index of the vent it starts at. */
  vent: number;
  /** Points from the vent downhill: x, y (the surface height), z. */
  points: [number, number, number][];
  /** Distance along the channel at each point, from 0 at the vent. */
  distances: number[];
  /** Full width at the vent; channels widen a little as they go. */
  width: number;
  /** How far this channel's lava could reach (the Runny setting). */
  reach: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Channels per vent for the "How much" setting: 1 to 3, more for the main vent. */
export function channelsPerVent(amount: number, main: boolean): number {
  const base = 1 + Math.floor((amount / 100) * 2.99);
  return main ? base : Math.max(1, base - 1);
}

/** No more channels than this in total, whatever the settings. */
export const MAX_CHANNELS = 12;

/** Lava width at the vent for the "How much" setting. */
export const channelWidth = (amount: number, baseRadius: number) =>
  lerp(1.5, 4.4, amount / 100) * Math.max(0.7, baseRadius / 40);

/** How far lava reaches for the "How runny" setting, from a little way to beyond the foot. */
export const channelReach = (runny: number, baseRadius: number) =>
  lerp(0.25, 1.5, runny / 100) * baseRadius;

/** Traces every lava channel for a Volcano. */
export function traceChannels(
  field: VolcanoField,
  lava: Pick<VolcanoParams, 'runny' | 'amount' | 'seed'>,
): LavaChannel[] {
  const random = seededRandom(subSeed(lava.seed, 'channels'));
  const reach = channelReach(lava.runny, field.baseRadius);
  const width = channelWidth(lava.amount, field.baseRadius);
  const step = Math.max(0.35, field.baseRadius / 70);
  const channels: LavaChannel[] = [];

  field.vents.forEach((vent, ventIndex) => {
    const count = channelsPerVent(lava.amount, vent.main);
    const first = random() * Math.PI * 2;
    for (let c = 0; c < count && channels.length < MAX_CHANNELS; c++) {
      // Spread a vent's channels round it, then let each find the lowest way over the rim.
      const aim = first + (c / count) * Math.PI * 2 + (random() - 0.5) * 0.8;
      const start = lowestRimPoint(field, vent, aim);
      const points: [number, number, number][] = [[start.x, start.y, start.z]];
      const distances = [0];
      let x = start.x;
      let z = start.z;
      let y = start.y;
      let heading = Math.atan2(start.z - vent.z, start.x - vent.x);
      let travelled = 0;
      const wander = random() * 1000;
      while (travelled < reach) {
        const next = downhillStep(field, x, z, y, heading, step, wander + travelled * 0.15);
        if (!next) break;
        travelled += Math.hypot(next.x - x, next.z - z);
        ({ x, y, z } = next);
        heading = next.heading;
        points.push([x, y, z]);
        distances.push(travelled);
        if (Math.abs(x) > WORLD_HALF_SIZE - 1 || Math.abs(z) > WORLD_HALF_SIZE - 1) break;
      }
      if (points.length > 2) channels.push({ vent: ventIndex, points, distances, width, reach });
    }
  });
  return channels;
}

/**
 * Where lava leaves a vent: the lowest point on the rim near the aimed direction, just outside
 * the vent, so the channel starts at the vent and only goes downhill from there.
 */
function lowestRimPoint(
  field: VolcanoField,
  vent: VolcanoField['vents'][number],
  aim: number,
): { x: number; y: number; z: number } {
  let best = { x: vent.x, y: Infinity, z: vent.z };
  const distance = vent.radius * 1.05 + 0.3;
  for (let i = -3; i <= 3; i++) {
    const angle = aim + i * 0.18;
    const x = vent.x + Math.cos(angle) * distance * (1 + field.stretch * (vent.main ? 1 : 0));
    const z = vent.z + Math.sin(angle) * distance;
    const y = field.heightAt(x, z);
    if (y < best.y) best = { x, y, z };
  }
  return best;
}

/**
 * One step downhill: the lowest of several headings near the current one (so the flow keeps
 * going roughly the same way), or of every heading if those all climb. Returns null at the
 * bottom of a dip, where lava would pool.
 */
function downhillStep(
  field: VolcanoField,
  x: number,
  z: number,
  y: number,
  heading: number,
  step: number,
  wander: number,
): { x: number; y: number; z: number; heading: number } | null {
  const meander = Math.sin(wander) * 0.25;
  const tryHeadings = (headings: number[]) => {
    let best: { x: number; y: number; z: number; heading: number } | null = null;
    let bestScore = Infinity;
    for (const candidate of headings) {
      const nx = x + Math.cos(candidate) * step;
      const nz = z + Math.sin(candidate) * step;
      const ny = field.heightAt(nx, nz);
      if (ny >= y - 1e-4) continue;
      // A small preference for going straight, so channels do not zig-zag.
      const score = ny + Math.abs(candidate - heading - meander) * step * 0.04;
      if (score < bestScore) {
        bestScore = score;
        best = { x: nx, y: ny, z: nz, heading: candidate };
      }
    }
    return best;
  };
  const near = [-1.2, -0.8, -0.4, -0.15, 0, 0.15, 0.4, 0.8, 1.2].map(
    (turn) => heading + meander + turn,
  );
  return (
    tryHeadings(near) ??
    tryHeadings(Array.from({ length: 16 }, (_, i) => heading + (i / 16) * Math.PI * 2))
  );
}
