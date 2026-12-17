import { describe, expect, it } from 'vitest';
import { seededRandom } from '../../quiz/generate';
import { footprintCreatures } from '../footprints/footprints';
import {
  TRACKER_OPTIONS,
  TRACKER_ROUNDS,
  buildTrackRounds,
  trackerHint,
  trailPrints,
} from './tracker';

describe('Footprint Tracker (G7)', () => {
  it('builds rounds from Creatures with footprints, the answer always among the options', () => {
    for (const level of ['easy', 'expert'] as const) {
      const rounds = buildTrackRounds(level, seededRandom(5));
      expect(rounds).toHaveLength(TRACKER_ROUNDS[level]);
      for (const round of rounds) {
        expect(round.creature.footprint).toBeDefined();
        expect(round.options).toHaveLength(TRACKER_OPTIONS[level]);
        expect(round.options).toContain(round.creature);
        expect(round.options.every((option) => option.footprint)).toBe(true);
      }
    }
  });

  it('gives a footprint hint, then a size and diet hint', () => {
    const brachio = footprintCreatures().find((creature) => creature.id === 'brachiosaurus')!;
    expect(trackerHint(brachio, 'easy', 0)).toBe('');
    expect(trackerHint(brachio, 'easy', 1)).toMatch(/like an elephant’s.*four big legs/);
    expect(trackerHint(brachio, 'easy', 2)).toBe('It ate plants. It was about 22 metres long.');
  });

  it('lays the prints left and right up the trail', () => {
    const prints = trailPrints(4);
    expect(prints.map((print) => print.x)).toEqual([30, 58, 30, 58]);
    expect(prints[0]!.y).toBeGreaterThan(prints[3]!.y);
  });
});
