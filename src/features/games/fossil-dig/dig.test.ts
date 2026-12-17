import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../quiz/generate';
import { bonesForLevel, SKELETONS } from '../skeletons/skeletons';
import {
  BRUSH_RADIUS,
  brushAt,
  brushLine,
  buryBones,
  CELL,
  clearBox,
  createDirt,
  digGrid,
  FOUND_FRACTION,
  isFound,
  isOver,
  uncoveredFraction,
} from './dig';

describe('the dig site', () => {
  it('clears the dirt under the brush, once', () => {
    const dirt = createDirt();
    expect(dirt.cols).toBe(64);
    expect(dirt.rows).toBe(36);
    const cleared = brushAt(dirt, 100, 100, 20);
    expect(cleared).toBeGreaterThan(8);
    expect(brushAt(dirt, 100, 100, 20)).toBe(0);
  });

  it('brushes a whole stroke without gaps', () => {
    const dirt = createDirt();
    brushLine(dirt, [20, 50], [300, 50], 15);
    expect(uncoveredFraction(dirt, { x: 20, y: 45, width: 280, height: 10 })).toBe(1);
  });

  it('counts a bone as found once enough of the dirt over it is gone', () => {
    const box = { x: 100, y: 100, width: 100, height: 100 };
    const dirt = createDirt();
    expect(isFound(dirt, box)).toBe(false);
    // Brush the left half: 50% is not enough.
    for (let y = 100; y < 200; y += CELL) brushLine(dirt, [100, y], [145, y], 6);
    expect(uncoveredFraction(dirt, box)).toBeCloseTo(0.5, 1);
    expect(isFound(dirt, box)).toBe(false);
    for (let y = 100; y < 200; y += CELL) brushLine(dirt, [150, y], [165, y], 6);
    expect(uncoveredFraction(dirt, box)).toBeGreaterThanOrEqual(FOUND_FRACTION);
    expect(isFound(dirt, box)).toBe(true);
  });

  it('checks tiny boxes against the cell under them', () => {
    const dirt = createDirt();
    const tiny = { x: 52, y: 52, width: 4, height: 4 };
    expect(isFound(dirt, tiny)).toBe(false);
    clearBox(dirt, tiny);
    expect(isFound(dirt, tiny)).toBe(true);
  });

  it('knows when the brush is over a bone', () => {
    const box = { x: 10, y: 10, width: 20, height: 20 };
    expect(isOver(box, 15, 15)).toBe(true);
    expect(isOver(box, 40, 15)).toBe(false);
    expect(isOver(box, 40, 15, 10)).toBe(true);
  });

  it('has a bigger brush at Easy', () => {
    expect(BRUSH_RADIUS.easy).toBeGreaterThan(BRUSH_RADIUS.expert);
  });

  it('gives every bone its own square of the dig site', () => {
    expect(digGrid(4)).toEqual({ cols: 2, rows: 2 });
    expect(digGrid(9)).toEqual({ cols: 4, rows: 3 });
    for (const skeleton of SKELETONS) {
      for (const level of ['easy', 'expert'] as const) {
        const bones = bonesForLevel(skeleton, level);
        const buried = buryBones(bones, seededRandom(3));
        expect(buried.map((b) => b.bone.id)).toEqual(bones.map((b) => b.id));
        for (const { box } of buried) {
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.y).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(640);
          expect(box.y + box.height).toBeLessThanOrEqual(360);
        }
        // No two bones overlap.
        for (const a of buried) {
          for (const b of buried) {
            if (a === b) continue;
            const apart =
              a.box.x + a.box.width <= b.box.x ||
              b.box.x + b.box.width <= a.box.x ||
              a.box.y + a.box.height <= b.box.y ||
              b.box.y + b.box.height <= a.box.y;
            expect(apart).toBe(true);
          }
        }
      }
    }
  });
});
