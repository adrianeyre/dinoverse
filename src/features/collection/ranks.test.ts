import { describe, expect, it } from 'vitest';
import { badges } from '../../data';
import { RANKS, rankFor, rankProgress, rankUp } from './ranks';

describe('Ranks (R2)', () => {
  it('goes Junior Digger → Fossil Hunter → Dino Detective → Professor Rex', () => {
    expect(RANKS.map((rank) => rank.name)).toEqual([
      'Junior Digger',
      'Fossil Hunter',
      'Dino Detective',
      'Professor Rex',
    ]);
    expect(rankFor(0).name).toBe('Junior Digger');
    expect(rankFor(2).name).toBe('Fossil Hunter');
    expect(rankFor(5).name).toBe('Dino Detective');
    expect(rankFor(99).name).toBe('Professor Rex');
  });

  it('can reach the top Rank with the Badges there are', () => {
    expect(RANKS.at(-1)!.badges).toBeLessThanOrEqual(badges.length);
  });

  it('shows progress to the next Rank', () => {
    expect(rankProgress(3)).toMatchObject({ toGo: 2, fraction: 1 / 3 });
    expect(rankProgress(3).next?.name).toBe('Dino Detective');
    expect(rankProgress(20)).toMatchObject({ toGo: 0, fraction: 1 });
    expect(rankProgress(20).next).toBeUndefined();
  });

  it('spots a new Rank only when the count crosses a line', () => {
    expect(rankUp(1, 2)?.name).toBe('Fossil Hunter');
    expect(rankUp(2, 3)).toBeUndefined();
    expect(rankUp(4, 9)?.name).toBe('Professor Rex');
  });
});
