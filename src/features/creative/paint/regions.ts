/**
 * Paint-by-part regions (C2). The Life models are single meshes, so a Creature's `paint` block
 * describes its parts as boxes in model coordinates. Each point belongs to the first part whose
 * boxes contain it, and the one part without boxes takes everything else.
 */
import type { PaintRegions } from '../../../data/schema';

export type Point = readonly [number, number, number];

/** The part id for a point in the model's own coordinates (metres). */
export function classifyPoint(paint: PaintRegions, point: Point): string {
  for (const part of paint.parts) {
    if (!part.boxes) continue;
    const inside = part.boxes.some((box) =>
      point.every((value, axis) => value >= box.min[axis]! && value <= box.max[axis]!),
    );
    if (inside) return part.id;
  }
  return restPart(paint).id;
}

/** The part with no boxes, which takes everything else. */
export function restPart(paint: PaintRegions) {
  return paint.parts.find((part) => !part.boxes) ?? paint.parts[paint.parts.length - 1]!;
}

/** Keeps only colours for parts this Creature has, so old or imported paintings stay safe. */
export function knownColours(
  paint: PaintRegions,
  colours: Record<string, string>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of paint.parts) {
    const colour = colours[part.id];
    if (colour) out[part.id] = colour;
  }
  return out;
}
