import { describe, expect, it } from 'vitest';
import { makeCreature } from '../../test/fixtures';
import {
  MAX_LINEUP,
  defaultLineup,
  lineupFromParams,
  pickerResults,
  presetsFor,
  resultsMessage,
  sameLineup,
  softBreaks,
  spreadBySize,
} from './lineup';

const at = (id: string, lengthM: number, extra: Parameters<typeof makeCreature>[0] | object = {}) =>
  makeCreature({
    id,
    name: id[0]!.toUpperCase() + id.slice(1),
    size: { lengthM, heightM: lengthM / 3, weightKg: lengthM * 100 },
    ...extra,
  });

const all = [
  at('tiny', 0.5, { tags: ['popular'], diet: 'carnivore' }),
  at('small', 2, { tags: ['hero'] }),
  at('mid', 6, { tags: ['hero', 'popular'], diet: 'carnivore' }),
  at('big', 12, { tags: ['hero', 'popular'], diet: 'carnivore', nickname: 'Big one' }),
  at('huge', 26, { tags: ['hero'] }),
  at('giant', 35),
  at('plain', 4),
  at('other', 8),
  at('extra', 10),
];

describe('the Size lineup rules (S2)', () => {
  it('spreads picks evenly from shortest to longest', () => {
    expect(spreadBySize(all, 3).map((c) => c.id)).toEqual(['tiny', 'other', 'giant']);
    expect(spreadBySize(all, 1).map((c) => c.id)).toEqual(['giant']);
    expect(spreadBySize(all.slice(0, 2), 5)).toHaveLength(2);
    expect(spreadBySize(all, 0)).toEqual([]);
  });

  it('starts with four famous Creatures from small to huge', () => {
    expect(defaultLineup(all)).toEqual(['small', 'mid', 'big', 'huge']);
    // Without any famous Creatures it falls back to the first four.
    expect(defaultLineup(all.map((c) => ({ ...c, tags: [] })))).toEqual(
      all.slice(0, 4).map((c) => c.id),
    );
  });

  it('reads the lineup from the address, keeping deep links working', () => {
    const read = (search: string) => lineupFromParams(new URLSearchParams(search), all);
    expect(read('')).toEqual(defaultLineup(all));
    expect(read('with=')).toEqual([]);
    expect(read('with=big,nobody,tiny,big')).toEqual(['big', 'tiny']);
    expect(read(`with=${all.map((c) => c.id).join(',')}`)).toHaveLength(MAX_LINEUP);
  });

  it('works out the quick lineups from the data', () => {
    const presets = Object.fromEntries(presetsFor(all).map((p) => [p.id, p.ids]));
    expect(presets.giants).toEqual(['other', 'extra', 'big', 'huge', 'giant']);
    expect(presets.tiny).toEqual(['tiny', 'small', 'plain', 'mid', 'other']);
    expect(presets['meat-eaters']).toEqual(['tiny', 'mid', 'big']);
    expect(presets.famous).toEqual(['small', 'mid', 'big', 'huge']);
    // A quick lineup with nobody in it is left out.
    expect(presetsFor([at('solo', 3)]).map((p) => p.id)).toEqual(['giants', 'tiny']);
  });

  it('compares lineups in any order', () => {
    expect(sameLineup(['a', 'b'], ['b', 'a'])).toBe(true);
    expect(sameLineup(['a'], ['a', 'b'])).toBe(false);
  });

  it('searches by name or nickname and filters by size', () => {
    expect(pickerResults(all, 'big one', 'all').map((c) => c.id)).toEqual(['big']);
    expect(pickerResults(all, '', 'giant').map((c) => c.id)).toEqual(['huge', 'giant']);
    expect(pickerResults(all, 'i', 'small').map((c) => c.id)).toEqual(['tiny']);
  });

  it('says how many Creatures were found', () => {
    expect(resultsMessage(131, 131, false)).toBe('All 131 Creatures');
    expect(resultsMessage(12, 131, true)).toBe('12 Creatures found');
    expect(resultsMessage(1, 131, true)).toBe('1 Creature found');
    expect(resultsMessage(0, 131, true)).toBe('No Creatures found');
  });

  it('lets long names break before their ending', () => {
    expect(softBreaks('Carcharodontosaurus')).toBe('Carcharodonto\u00ADsaurus');
    expect(softBreaks('Velociraptor')).toBe('Veloci\u00ADraptor');
    expect(softBreaks('T. rex')).toBe('T. rex');
    expect(softBreaks('Allosaurus')).toBe('Allo\u00ADsaurus');
  });
});
