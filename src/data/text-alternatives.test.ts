// @vitest-environment node
/**
 * Text alternatives in the content (#99, PRD §11.3): every picture in the data has alt text, and
 * every recorded name has its phonetic spelling to read.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { creatures } from '.';

const DATA = resolve('src/data');
const jsonFiles = [
  ...readdirSync(DATA).filter((file) => file.endsWith('.json')),
  ...readdirSync(join(DATA, 'creatures')).map((file) => join('creatures', file)),
];

/** Every object in a JSON value that names a picture file, with where it was found. */
function pictures(value: unknown, path: string, found: { path: string; picture: object }[] = []) {
  if (Array.isArray(value)) value.forEach((item, i) => pictures(item, `${path}[${i}]`, found));
  else if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    if (typeof record.file === 'string' && /\.(svg|png|jpe?g|webp)$/.test(record.file)) {
      found.push({ path, picture: record });
    }
    for (const [key, child] of Object.entries(record)) pictures(child, `${path}.${key}`, found);
  }
  return found;
}

describe('text alternatives in the content', () => {
  const all = jsonFiles.flatMap((file) =>
    pictures(JSON.parse(readFileSync(join(DATA, file), 'utf8')), file),
  );

  it('finds the pictures to check', () => {
    expect(all.length).toBeGreaterThan(creatures.length);
  });

  it.each(jsonFiles)('every picture in %s has alt text', (file) => {
    const missing = all
      .filter(({ path }) => path.startsWith(file))
      .filter(({ picture }) => {
        const alt = (picture as { alt?: unknown }).alt;
        return typeof alt !== 'string' || alt.trim().length < 3;
      })
      .map(({ path }) => path);
    expect(missing).toEqual([]);
  });

  it('gives every Creature a phonetic name to read, as well as any recording', () => {
    for (const creature of creatures) {
      expect(creature.pronunciation.text.trim(), creature.id).not.toBe('');
      expect(creature.image.alt.trim(), creature.id).not.toBe('');
    }
  });
});
