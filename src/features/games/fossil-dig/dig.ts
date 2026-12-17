/**
 * The rules of the dig site, kept apart from the drawing so they can be tested. The site is the
 * 640×360 frame cut into a coarse grid of dirt cells. Brushing clears the cells under the brush;
 * a bone is found once enough of the dirt over it is gone.
 */
import type { Level } from '../../../lib/storage/state';
import type { Random } from '../../quiz/generate';
import { shuffle } from '../../quiz/generate';
import type { Box } from '../skeletons/shapes';
import { VIEW_HEIGHT, VIEW_WIDTH, type Bone } from '../skeletons/skeletons';

/** Size of one dirt cell, in frame units. 64×36 cells is plenty and cheap to check. */
export const CELL = 10;

/** The share of the dirt over a bone that must be brushed away before it counts as found. */
export const FOUND_FRACTION = 0.6;

/** Brush radius in frame units: a bigger brush at Easy. */
export const BRUSH_RADIUS: Record<Level, number> = { easy: 46, expert: 30 };

export interface Dirt {
  cols: number;
  rows: number;
  /** 1 where the dirt has been brushed away. */
  cleared: Uint8Array;
}

export function createDirt(width = VIEW_WIDTH, height = VIEW_HEIGHT): Dirt {
  const cols = Math.ceil(width / CELL);
  const rows = Math.ceil(height / CELL);
  return { cols, rows, cleared: new Uint8Array(cols * rows) };
}

/** Clears the cells whose centres are under a round brush. Returns how many were newly cleared. */
export function brushAt(dirt: Dirt, x: number, y: number, radius: number): number {
  let changed = 0;
  const c0 = Math.max(0, Math.floor((x - radius) / CELL));
  const c1 = Math.min(dirt.cols - 1, Math.floor((x + radius) / CELL));
  const r0 = Math.max(0, Math.floor((y - radius) / CELL));
  const r1 = Math.min(dirt.rows - 1, Math.floor((y + radius) / CELL));
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      const dx = (c + 0.5) * CELL - x;
      const dy = (r + 0.5) * CELL - y;
      const i = r * dirt.cols + c;
      if (dx * dx + dy * dy <= radius * radius && !dirt.cleared[i]) {
        dirt.cleared[i] = 1;
        changed++;
      }
    }
  }
  return changed;
}

/** Brushes along a stroke, so a quick swipe leaves no gaps. */
export function brushLine(
  dirt: Dirt,
  from: readonly [number, number],
  to: readonly [number, number],
  radius: number,
): number {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const steps = Math.max(1, Math.ceil(length / (radius / 2)));
  let changed = 0;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    changed += brushAt(
      dirt,
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      radius,
    );
  }
  return changed;
}

/** The cells whose centres fall inside a box (at least the one under its middle). */
function cellsIn(dirt: Dirt, box: Box): number[] {
  const cells: number[] = [];
  const c0 = Math.max(0, Math.ceil(box.x / CELL - 0.5));
  const c1 = Math.min(dirt.cols - 1, Math.floor((box.x + box.width) / CELL - 0.5));
  const r0 = Math.max(0, Math.ceil(box.y / CELL - 0.5));
  const r1 = Math.min(dirt.rows - 1, Math.floor((box.y + box.height) / CELL - 0.5));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) cells.push(r * dirt.cols + c);
  if (cells.length === 0) {
    const c = Math.min(dirt.cols - 1, Math.max(0, Math.floor((box.x + box.width / 2) / CELL)));
    const r = Math.min(dirt.rows - 1, Math.max(0, Math.floor((box.y + box.height / 2) / CELL)));
    cells.push(r * dirt.cols + c);
  }
  return cells;
}

/** How much of the dirt over a box has been brushed away, from 0 to 1. */
export function uncoveredFraction(dirt: Dirt, box: Box): number {
  const cells = cellsIn(dirt, box);
  return cells.filter((i) => dirt.cleared[i]).length / cells.length;
}

export const isFound = (dirt: Dirt, box: Box) => uncoveredFraction(dirt, box) >= FOUND_FRACTION;

/** Clears all the dirt over a box, so a found bone shows clearly. */
export function clearBox(dirt: Dirt, box: Box) {
  for (const i of cellsIn(dirt, box)) dirt.cleared[i] = 1;
}

/** True when a point is over a box (with a little room round it). */
export const isOver = (box: Box, x: number, y: number, room = 0) =>
  x >= box.x - room &&
  x <= box.x + box.width + room &&
  y >= box.y - room &&
  y <= box.y + box.height + room;

/** Where one bone lies buried in the dig site. */
export interface Buried {
  bone: Bone;
  /** The bone's box in the dig site. */
  box: Box;
  /** Draws the bone (from its skeleton position) at its place in the dig site. */
  transform: string;
}

/** Columns and rows of the dig-site grid, one bone per square. */
export function digGrid(count: number): { cols: number; rows: number } {
  if (count <= 4) return { cols: 2, rows: 2 };
  if (count <= 6) return { cols: 3, rows: 2 };
  if (count <= 8) return { cols: 4, rows: 2 };
  return { cols: 4, rows: 3 };
}

/**
 * Scatters the bones over the dig site: one per square of a grid, in a random order, a little
 * off-centre, and scaled to fit their square (small bones are made bigger, so they are easy to
 * find and tap).
 */
export function buryBones(bones: readonly Bone[], random: Random): Buried[] {
  const { cols, rows } = digGrid(bones.length);
  const cellW = VIEW_WIDTH / cols;
  const cellH = VIEW_HEIGHT / rows;
  const squares = shuffle(
    Array.from({ length: cols * rows }, (_, i) => i),
    random,
  ).slice(0, bones.length);
  return bones.map((bone, i) => {
    const square = squares[i]!;
    const scale = Math.min((0.72 * cellW) / bone.box.width, (0.72 * cellH) / bone.box.height, 1.6);
    const width = bone.box.width * scale;
    const height = bone.box.height * scale;
    const jitterX = (random() - 0.5) * (cellW - width) * 0.6;
    const jitterY = (random() - 0.5) * (cellH - height) * 0.6;
    const x = (square % cols) * cellW + (cellW - width) / 2 + jitterX;
    const y = Math.floor(square / cols) * cellH + (cellH - height) / 2 + jitterY;
    const box = { x, y, width, height };
    const r = (n: number) => Math.round(n * 100) / 100;
    return {
      bone,
      box,
      transform: `translate(${r(x)} ${r(y)}) scale(${r(scale)}) translate(${-bone.box.x} ${-bone.box.y})`,
    };
  });
}
