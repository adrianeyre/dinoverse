import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { creatures } from '../../../data';
import type { Creature } from '../../../data/schema';
import { makeCreature } from '../../../test/fixtures';
import { seededRandom } from '../../quiz/generate';
import {
  OPTIONS,
  ROAR_LABEL,
  ROUNDS,
  buildRounds,
  clueSteps,
  cluesAfter,
  outOfClues,
  roarAudioOf,
} from './clues';
import { silhouetteSvg } from '../../../lib/silhouette';

const stego = creatures.find((creature) => creature.id === 'stegosaurus')!;
const kinds = (creature: Creature, misses: number, start?: 'silhouette' | 'footprint') => {
  const steps = clueSteps(creature, 'easy', start);
  return cluesAfter(steps, misses).clues.map((clue) => clue.kind);
};

describe('Guess the Dino clues (G3)', () => {
  it('gets easier with each miss', () => {
    expect(kinds(stego, 0)).toEqual(['silhouette']);
    expect(kinds(stego, 1)).toEqual(['silhouette', 'footprint', 'roar']);
    expect(kinds(stego, 2)).toEqual(['silhouette', 'footprint', 'roar', 'fact']);
    const steps = clueSteps(stego, 'easy');
    expect(cluesAfter(steps, 2).fewerOptions).toBe(false);
    expect(cluesAfter(steps, 3).fewerOptions).toBe(true);
    expect(outOfClues(steps, 3)).toBe(false);
    expect(outOfClues(steps, 4)).toBe(true);
  });

  it('can start with the footprint instead', () => {
    expect(kinds(stego, 0, 'footprint')).toEqual(['footprint']);
    expect(kinds(stego, 1, 'footprint')).toEqual(['footprint', 'silhouette', 'roar']);
  });

  it('starts with the silhouette when a Creature has no footprint', () => {
    const plain = makeCreature({
      id: 'plain',
      name: 'Plain',
      footprint: undefined,
      sounds: undefined,
    });
    expect(kinds(plain, 0, 'footprint')).toEqual(['silhouette']);
    expect(kinds(plain, 1, 'footprint')).toEqual(['silhouette', 'fact']);
  });

  it("uses each Creature's own call as its roar clue (A1)", () => {
    for (const creature of creatures) {
      expect(roarAudioOf(creature)).toEqual({
        file: creature.sounds!.call!.file,
        description: creature.sounds!.call!.description,
      });
      expect(kinds(creature, 10)).toContain('roar');
    }
  });

  it('has no roar clue for a Creature without a call', () => {
    const quiet = makeCreature({ id: 'quiet', name: 'Quiet', sounds: undefined });
    expect(roarAudioOf(quiet)).toBeUndefined();
    expect(kinds(quiet, 10)).not.toContain('roar');
  });

  it('labels every roar clue "Scientists are not sure what it sounded like"', () => {
    expect(ROAR_LABEL).toBe('Scientists are not sure what it sounded like');
    const clues = cluesAfter(clueSteps(stego, 'expert'), 1).clues;
    const roar = clues.find((clue) => clue.kind === 'roar');
    expect(roar).toEqual({
      kind: 'roar',
      file: 'audio/creatures/stegosaurus-call.mp3',
      description: stego.sounds!.call!.description,
      label: ROAR_LABEL,
    });
  });

  it('plays 3 rounds at Easy and 5 at Expert, each with the answer among the options', () => {
    for (const level of ['easy', 'expert'] as const) {
      const rounds = buildRounds(level, seededRandom(7));
      expect(rounds).toHaveLength(ROUNDS[level]);
      expect(new Set(rounds.map((round) => round.creature.id)).size).toBe(ROUNDS[level]);
      for (const round of rounds) {
        expect(round.options).toHaveLength(OPTIONS[level]);
        expect(round.options).toContain(round.creature);
      }
    }
    expect(ROUNDS).toEqual({ easy: 3, expert: 5 });
  });

  it('turns a Creature drawing into a silhouette without its backdrop', () => {
    const svg = readFileSync(resolve('public', stego.image.file), 'utf8');
    const url = silhouetteSvg(svg)!;
    expect(url).toMatch(/^data:image\/svg\+xml/);
    const out = decodeURIComponent(url.split(',')[1]!);
    expect(out).not.toContain('#f4ead5');
    expect(out).not.toContain('#d9c9a3');
    expect(out).not.toContain('<title');
    expect(out).toContain('fill:#000!important');
    // The plates are still there.
    expect(out).toContain('#b5563a');
    expect(silhouetteSvg('not an svg')).toBeNull();
  });
});
