import { describe, expect, it } from 'vitest';
import { layoutLabels, spread } from './label-layout';

describe('spread', () => {
  it('keeps values that are already far enough apart', () => {
    expect(spread([10, 50, 90], 30, 0, 100)).toEqual([10, 50, 90]);
  });

  it('pushes crowded values apart by at least the gap', () => {
    const out = spread([40, 41, 42], 20, 0, 200);
    expect(out[1]! - out[0]!).toBeGreaterThanOrEqual(20);
    expect(out[2]! - out[1]!).toBeGreaterThanOrEqual(20);
  });

  it('shifts rows back up when they would run off the bottom', () => {
    const out = spread([95, 96, 97], 20, 0, 100);
    expect(out).toEqual([60, 80, 100]);
  });

  it('shares the space evenly when there are too many rows', () => {
    const out = spread([50, 50, 50, 50, 50], 40, 0, 100);
    expect(out).toEqual([0, 25, 50, 75, 100]);
  });
});

describe('layoutLabels', () => {
  const options = { width: 1000, height: 600, labelWidth: 150, rowHeight: 40, margin: 10 };

  it('puts the left-most half of the bones in the left column', () => {
    const placements = layoutLabels(
      [
        { id: 'skull', x: 100, y: 100, visible: true },
        { id: 'tail', x: 900, y: 200, visible: true },
        { id: 'femur', x: 500, y: 300, visible: true },
        { id: 'toes', x: 520, y: 550, visible: true },
      ],
      options,
    );
    const side = Object.fromEntries(placements.map((p) => [p.id, p.side]));
    expect(side).toEqual({ skull: 'left', femur: 'left', toes: 'right', tail: 'right' });
    const left = placements.find((p) => p.id === 'skull')!;
    expect(left.left).toBe(10);
    expect(left.lineX).toBe(160);
    const right = placements.find((p) => p.id === 'tail')!;
    expect(right.left).toBe(840);
    expect(right.lineX).toBe(840);
  });

  it('leaves out bones behind the camera', () => {
    const placements = layoutLabels(
      [
        { id: 'skull', x: 100, y: 100, visible: true },
        { id: 'hidden', x: 200, y: 100, visible: false },
      ],
      options,
    );
    expect(placements.map((p) => p.id)).toEqual(['skull']);
  });

  it('never overlaps two labels in the same column', () => {
    const points = Array.from({ length: 10 }, (_, i) => ({
      id: `b${i}`,
      x: i < 5 ? 100 : 900,
      y: 300 + i,
      visible: true,
    }));
    const placements = layoutLabels(points, options);
    for (const side of ['left', 'right'] as const) {
      const ys = placements
        .filter((p) => p.side === side)
        .map((p) => p.centreY)
        .sort((a, b) => a - b);
      for (let i = 1; i < ys.length; i += 1) expect(ys[i]! - ys[i - 1]!).toBeGreaterThanOrEqual(40);
      expect(ys[0]).toBeGreaterThanOrEqual(30);
      expect(ys.at(-1)).toBeLessThanOrEqual(570);
    }
  });
});
