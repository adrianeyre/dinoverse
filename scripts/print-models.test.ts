// @vitest-environment node
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { validateContent } from './lib/content.ts';
import { checkCredits } from './lib/credits.ts';
import {
  checkPrintMesh,
  checkPrintModels,
  parseBinaryStl,
  type StlMesh,
} from './lib/print-models.ts';
import { creditSchema } from '../src/data/schema.ts';

type Tri = [number[], number[], number[]];

/** An outward-facing cube of the given size (mm) as 12 triangles, offset along x. */
function cube(size = 100, offset = 0): Tri[] {
  const p = (x: number, y: number, z: number) => [x * size + offset, y * size, z * size];
  const quads = [
    [p(0, 0, 0), p(0, 1, 0), p(1, 1, 0), p(1, 0, 0)], // bottom (z = 0, facing -z)
    [p(0, 0, 1), p(1, 0, 1), p(1, 1, 1), p(0, 1, 1)], // top
    [p(0, 0, 0), p(1, 0, 0), p(1, 0, 1), p(0, 0, 1)], // front (y = 0)
    [p(0, 1, 0), p(0, 1, 1), p(1, 1, 1), p(1, 1, 0)], // back
    [p(0, 0, 0), p(0, 0, 1), p(0, 1, 1), p(0, 1, 0)], // left (x = 0)
    [p(1, 0, 0), p(1, 1, 0), p(1, 1, 1), p(1, 0, 1)], // right
  ];
  return quads.flatMap(([a, b, c, d]) => [
    [a!, b!, c!],
    [a!, c!, d!],
  ]);
}

/** Encodes triangles as a binary STL. */
function toStl(tris: Tri[]): Uint8Array {
  const bytes = new Uint8Array(84 + tris.length * 50);
  const view = new DataView(bytes.buffer);
  view.setUint32(80, tris.length, true);
  tris.forEach((tri, t) => {
    tri.flat().forEach((value, i) => view.setFloat32(84 + t * 50 + 12 + i * 4, value, true));
  });
  return bytes;
}

const mesh = (tris: Tri[]): StlMesh => parseBinaryStl(toStl(tris));

describe('gate 5: 3D-print files', () => {
  it('passes a closed, outward-facing cube', () => {
    const result = checkPrintMesh(mesh(cube()));
    expect(result.problems).toEqual([]);
    expect(result.shells).toBe(1);
    expect(result.volumeMm3).toBeCloseTo(1_000_000);
    expect(result.sizeMm).toEqual([100, 100, 100]);
  });

  it('finds a hole', () => {
    const result = checkPrintMesh(mesh(cube().slice(1)));
    expect(result.openEdges).toBeGreaterThan(0);
    expect(result.problems.join()).toMatch(/not watertight/);
  });

  it('finds a flipped face', () => {
    const tris = cube();
    const [a, b, c] = tris[0]!;
    tris[0] = [a, c, b];
    expect(checkPrintMesh(mesh(tris)).problems.join()).toMatch(/flipped/);
  });

  it('finds an inside-out model', () => {
    const tris = cube().map(([a, b, c]): Tri => [a, c, b]);
    expect(checkPrintMesh(mesh(tris)).problems.join()).toMatch(/no positive volume/);
  });

  it('finds loose pieces', () => {
    const result = checkPrintMesh(mesh([...cube(60), ...cube(60, 100)]));
    expect(result.shells).toBe(2);
    expect(result.problems.join()).toMatch(/2 separate pieces/);
  });

  it('finds a model at the wrong size', () => {
    expect(checkPrintMesh(mesh(cube(5))).problems.join()).toMatch(/5 mm long/);
  });

  it('rejects files that are not binary STL', () => {
    expect(() => parseBinaryStl(new TextEncoder().encode('solid cube\nendsolid cube\n'))).toThrow();
  });

  it('passes every committed print file', () => {
    const { content } = validateContent(resolve('src/data'));
    const results = checkPrintModels(resolve('public'), content);
    expect(results.length).toBeGreaterThanOrEqual(10);
    expect(results.filter((result) => result.problems.length > 0)).toEqual([]);
    // Reads every STL in full, so it grows with the roster.
  }, 60_000);

  it('every print file belongs to a Credit that allows 3D printing', () => {
    const { content } = validateContent(resolve('src/data'));
    expect(checkCredits(resolve('public'), content).unprintable).toEqual([]);
  });

  it('only allows print3d for licences that permit changed copies', () => {
    const credit = {
      id: 'x',
      title: 'X',
      author: 'Someone',
      sourceUrl: 'https://example.com/x',
      modifications: 'None',
      files: ['models/x.glb'],
      print3d: true,
    };
    expect(creditSchema.safeParse({ ...credit, licence: 'CC BY 4.0' }).success).toBe(true);
    expect(creditSchema.safeParse({ ...credit, licence: 'CC BY-NC 4.0' }).success).toBe(false);
    expect(creditSchema.safeParse({ ...credit, licence: 'CC BY-ND 4.0' }).success).toBe(false);
  });

  it('reports a print file whose Credit does not allow printing', () => {
    const { content } = validateContent(resolve('src/data'));
    const rex = content.creatures.find(({ creature }) => creature.id === 'tyrannosaurus-rex')!;
    const credits = content.credits.map((credit) =>
      credit.id === rex.creature.models.life.credit ? { ...credit, print3d: false } : credit,
    );
    const report = checkCredits(resolve('public'), { ...content, credits });
    expect(report.unprintable).toContainEqual(
      expect.objectContaining({
        creature: 'tyrannosaurus-rex',
        file: 'models/print/t-rex-life.stl',
      }),
    );
  });
});
