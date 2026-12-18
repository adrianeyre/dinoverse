import { describe, expect, it } from 'vitest';
import credits from '../../data/credits.json';
import { PALETTE, colourName, newId } from './palette';
import {
  PARTS,
  PATTERNS,
  describeCreation,
  getPart,
  nameIdea,
  newCreation,
  patternStyle,
  suggestName,
} from './parts';

describe('parts library (C1)', () => {
  it('credits every part file', () => {
    const credited = new Set(credits.flatMap((credit) => credit.files));
    for (const part of Object.values(PARTS).flat()) {
      expect(credited, part.file).toContain(part.file);
    }
  });

  it('falls back to the first part of a kind for an unknown id', () => {
    expect(getPart('head', 'horned').id).toBe('horned');
    expect(getPart('head', 'laser-eyes').id).toBe('big-jaw');
    expect(getPart('tail', '').id).toBe('long');
  });

  it('draws patterns in the pattern colour and nothing for plain or unknown ones', () => {
    expect(String(patternStyle('spots', '#123456').backgroundImage)).toContain('#123456');
    expect(String(patternStyle('stripes', '#123456').backgroundImage)).toContain('#123456');
    expect(patternStyle('plain', '#123456')).toEqual({});
    expect(patternStyle('glitter', '#123456')).toEqual({});
    expect(PATTERNS.map((pattern) => pattern.id)).toEqual([
      'plain',
      'spots',
      'stripes',
      'speckles',
    ]);
  });

  it('suggests friendly names that fit in saved state', () => {
    expect(suggestName({ head: 'big-jaw', pattern: 'spots' })).toBe('Spotty Chompasaurus');
    expect(suggestName({ head: 'unknown', pattern: 'unknown' })).toBe('Smooth Chompasaurus');
    const ideas = Array.from({ length: 20 }, (_, n) => nameIdea(n));
    expect(new Set(ideas).size).toBeGreaterThan(10);
    for (const name of ideas) expect(name.length).toBeLessThanOrEqual(40);
  });

  it('describes a creation in words, not colour codes', () => {
    const creation = { ...newCreation('c1', '2026-12-14'), colour: '#ef8a2f' };
    expect(describeCreation(creation)).toBe(
      'Spotty Chompasaurus: an orange dinosaur with yellow spots, with a big-jaw head, a two-leg runner body and a long tail.',
    );
    expect(describeCreation({ ...creation, colour: '#000001', pattern: 'plain' })).toMatch(
      /: a colourful dinosaur, with/,
    );
  });

  it('names every palette colour and makes short ids', () => {
    for (const colour of PALETTE) {
      expect(colour.hex).toMatch(/^#[0-9a-f]{6}$/);
      expect(colourName(colour.hex)).toBe(colour.name);
    }
    expect(colourName('#ABCDEF')).toBe('a special colour');
    expect(newId('painting').length).toBeLessThanOrEqual(40);
    expect(newId('creation')).not.toBe(newId('creation'));
  });
});
