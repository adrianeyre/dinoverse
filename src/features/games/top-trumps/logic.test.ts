import { describe, expect, it } from 'vitest';
import { creatures, getCreature } from '../../../data';
import { makeCreature } from '../../../test/fixtures';
import { seededRandom } from '../../quiz/generate';
import {
  ROUNDS,
  STATS,
  compare,
  comparison,
  dealMatch,
  estimateNote,
  formatValue,
  getStat,
  matchSummary,
  roundMessage,
} from './logic';

const rex = getCreature('tyrannosaurus-rex')!;
const brachio = getCreature('brachiosaurus')!;
const raptor = getCreature('velociraptor')!;
const ankylo = getCreature('ankylosaurus')!;

describe('Dino Top Trumps stats (G8)', () => {
  it('reads values from size and stats', () => {
    expect(getStat('speed').value(rex)).toBe(rex.stats.speedKph);
    expect(getStat('weight').value(rex)).toBe(rex.size.weightKg);
    expect(getStat('biteForce').value(rex)).toBe(rex.stats.biteForce);
    expect(getStat('length').value(rex)).toBe(rex.size.lengthM);
  });

  it('marks speed, weight and bite force as estimates, but not length', () => {
    expect(STATS.filter((stat) => stat.estimate).map((stat) => stat.id)).toEqual([
      'speed',
      'weight',
      'biteForce',
    ]);
    expect(formatValue('speed', 25, 'easy')).toBe('≈ 25 km/h');
    expect(formatValue('weight', 46900, 'expert')).toBe('≈ 46,900 kg (46.9 tonnes)');
    expect(formatValue('biteForce', 5, 'easy')).toBe('≈ 5 out of 5');
    expect(formatValue('length', 12.3, 'easy')).toBe('12.3 m');
    expect(estimateNote('speed', rex)).toMatch(/^Scientists think… .*estimate/);
    expect(estimateNote('weight', rex)).toMatch(/estimate/);
    expect(estimateNote('biteForce', rex)).toMatch(/estimate/);
    expect(estimateNote('length', rex)).toBeNull();
  });

  it('compares stats: bigger wins, and equal values are a draw', () => {
    expect(compare(brachio, rex, 'weight')).toBe('win');
    expect(compare(rex, brachio, 'weight')).toBe('lose');
    expect(compare(rex, brachio, 'biteForce')).toBe('win');
    expect(compare(rex, ankylo, 'weight')).toBe('draw');
    expect(compare(raptor, rex, 'speed')).toBe('win');
  });

  it('words wins clearly, draws as draws, and losses gently', () => {
    expect(roundMessage('win', 'weight', brachio, rex, 'easy')).toBe(
      'Your Brachiosaurus was heavier. You win this round!',
    );
    expect(roundMessage('lose', 'weight', rex, brachio, 'easy')).toBe(
      "The computer's Brachiosaurus was heavier this time. Good try!",
    );
    expect(roundMessage('draw', 'weight', rex, ankylo, 'expert')).toBe(
      "It's a draw! T. rex and Ankylosaurus have the same weight: about 8,000 kg (8 tonnes).",
    );
  });

  it('gives friendly comparisons for Easy', () => {
    expect(comparison('weight', 46900)).toBe('about as heavy as 8 elephants');
    expect(comparison('weight', 15000)).toBe('about as heavy as 2½ elephants');
    expect(comparison('weight', 5000)).toBe('about as heavy as an elephant');
    expect(comparison('weight', 15)).toBe('lighter than a grown-up');
    expect(comparison('length', 22)).toBe('about as long as 2 buses');
    expect(comparison('length', 9.5)).toBe('nearly as long as a bus');
    expect(comparison('length', 1.8)).toBe('shorter than a car');
    expect(comparison('speed', 5)).toBe('about as fast as you walk');
    expect(comparison('biteForce', 5)).toBe('a bone-crushing bite');
  });

  it('deals a different pair for every round: 3 at Easy, 5 at Expert', () => {
    for (const level of ['easy', 'expert'] as const) {
      for (let seed = 1; seed <= 10; seed++) {
        const match = dealMatch(creatures, ROUNDS[level], seededRandom(seed));
        expect(match).toHaveLength(ROUNDS[level]);
        for (const { player, computer } of match) expect(player.id).not.toBe(computer.id);
      }
    }
    // A small roster is reshuffled rather than running out.
    const two = [rex, makeCreature({ id: 'twin', name: 'Twin' })];
    expect(dealMatch(two, 5, seededRandom(1))).toHaveLength(5);
    expect(dealMatch([rex], 3, seededRandom(1))).toEqual([]);
  });

  it('sums up a win, a loss and a draw happily', () => {
    expect(matchSummary(2, 1, 'easy')).toBe('You won 2 rounds to 1. Great picking!');
    expect(matchSummary(1, 3, 'expert')).toMatch(/^The computer won 3 rounds to 1 .*Good game!$/);
    expect(matchSummary(1, 1, 'easy')).toBe('It was a draw, 1 round each. Good game!');
  });
});
