import { describe, expect, it } from 'vitest';
import { MAX_CARD, fitBoard } from './fit';

describe('fitBoard', () => {
  it('uses two big columns on a phone held upright', () => {
    expect(fitBoard({ count: 6, width: 358, height: 600, gap: 12 })).toEqual({
      cols: 2,
      rows: 3,
      card: 144,
    });
  });

  it('spreads the cards into a wide row or two on a short, wide screen', () => {
    expect(fitBoard({ count: 6, width: 795, height: 147, gap: 12 })).toMatchObject({
      cols: 6,
      rows: 1,
    });
    expect(fitBoard({ count: 12, width: 1216, height: 419, gap: 12 })).toMatchObject({
      cols: 6,
      rows: 2,
    });
  });

  it('only tries column counts that fill every row', () => {
    for (const height of [200, 400, 800]) {
      const { cols } = fitBoard({ count: 12, width: 700, height, gap: 12 });
      expect(12 % cols).toBe(0);
    }
  });

  it('never makes a card bigger than the cap, and keeps the board inside the space', () => {
    const fit = fitBoard({ count: 6, width: 2000, height: 2000, gap: 12 });
    expect(fit.card).toBe(MAX_CARD);
    const tall = fitBoard({ count: 12, width: 390, height: 520, gap: 12 });
    const boardHeight = tall.rows * (tall.card / 0.75) + (tall.rows - 1) * 12;
    expect(boardHeight).toBeLessThanOrEqual(520);
    expect(tall.cols * tall.card + (tall.cols - 1) * 12).toBeLessThanOrEqual(390);
  });
});
