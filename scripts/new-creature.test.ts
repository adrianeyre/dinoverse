// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { creatureSchema, creditSchema } from '../src/data/schema.ts';
import { checkOptions, creatureEntry, creditEntries, plannedFiles } from './lib/new-creature.ts';

const options = {
  id: 'allosaurus',
  name: 'Allosaurus',
  short: 'allo',
  lifeCredit: 'pusztaiandras-allosaurus',
  sketchfabUid: '6c5142e093a147bdb86e0eeb837b476c',
  author: 'PAndras (PusztaiAndras)',
  licence: 'CC BY 4.0',
};

describe('new-creature scaffold', () => {
  it('accepts good options and rejects bad ones', () => {
    expect(checkOptions(options)).toEqual([]);
    expect(checkOptions({ ...options, id: 'Allo Saurus', sketchfabUid: 'abc' })).toHaveLength(2);
  });

  it('plans file names that match the existing Creatures', () => {
    expect(plannedFiles('allosaurus')).toMatchObject({
      life: 'models/allosaurus-life.glb',
      ar: 'models/ar/allosaurus-life-ar.glb',
      thumbnail: 'images/thumbnails/allosaurus.webp',
      nameAudio: 'audio/names/allosaurus.mp3',
    });
  });

  it('writes an entry that fails validation until it is filled in', () => {
    const entry = creatureEntry(options);
    expect(entry.quiz).toEqual(['q-allo-001', 'q-allo-002', 'q-allo-003']);
    const result = creatureSchema.safeParse(entry);
    expect(result.success).toBe(false);
    const fields = result.error!.issues.map((issue) => issue.path.join('.'));
    expect(fields).toEqual(
      expect.arrayContaining(['meaning', 'size.lengthM', 'facts.easy', 'regions']),
    );
  });

  it('adds a model Credit to fill in and a finished drawing Credit', () => {
    const [model, drawing] = creditEntries(options);
    expect(model!.sourceUrl).toBe(
      'https://sketchfab.com/3d-models/6c5142e093a147bdb86e0eeb837b476c',
    );
    expect(creditSchema.safeParse(model).success).toBe(false);
    expect(creditSchema.safeParse(drawing).success).toBe(true);
  });
});
