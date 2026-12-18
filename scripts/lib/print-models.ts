/**
 * CI gate 5: 3D-print files are print-ready (PRD C6, #85). A file passes when it is a binary STL
 * that forms one closed solid: every edge is shared by exactly two triangles that run in opposite
 * directions (watertight, manifold and consistently wound), the volume is positive (normals face
 * out), and its size is a sensible print size in millimetres.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LoadedContent } from './content.ts';

export interface StlMesh {
  /** Flat list of vertex positions, 9 numbers per triangle. */
  positions: Float32Array;
  triangles: number;
}

/** Parses a binary STL. ASCII STL is rejected, since every committed print file is binary. */
export function parseBinaryStl(bytes: Uint8Array): StlMesh {
  if (bytes.byteLength < 84) throw new Error('is too short to be a binary STL');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const triangles = view.getUint32(80, true);
  if (bytes.byteLength !== 84 + triangles * 50) {
    throw new Error(`says it has ${triangles} triangles but its size does not match (ASCII STL?)`);
  }
  const positions = new Float32Array(triangles * 9);
  for (let t = 0; t < triangles; t++) {
    const base = 84 + t * 50 + 12; // skip the stored normal
    for (let i = 0; i < 9; i++) positions[t * 9 + i] = view.getFloat32(base + i * 4, true);
  }
  return { positions, triangles };
}

export interface PrintCheck {
  triangles: number;
  /** Size of the bounding box in millimetres (x, y, z). */
  sizeMm: [number, number, number];
  volumeMm3: number;
  /** Separate connected pieces. A print-ready model is one piece. */
  shells: number;
  /** Edges not shared by exactly two triangles (holes or fins). */
  openEdges: number;
  /** Edges whose two triangles run the same way (flipped faces). */
  flippedEdges: number;
  problems: string[];
}

/** Smallest and largest sensible longest side for a home 3D print, in millimetres. */
export const PRINT_SIZE_MM = { min: 50, max: 250 } as const;

export function checkPrintMesh({ positions, triangles }: StlMesh): PrintCheck {
  // Weld vertices: Blender writes shared corners with identical floats.
  const ids = new Map<string, number>();
  const corner = new Uint32Array(triangles * 3);
  for (let c = 0; c < triangles * 3; c++) {
    const key = `${positions[c * 3]},${positions[c * 3 + 1]},${positions[c * 3 + 2]}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
    }
    corner[c] = id;
  }

  // Count each directed edge. A closed, consistently wound surface has every edge a→b exactly
  // once and its partner b→a exactly once.
  const directed = new Map<string, number>();
  const parent = Array.from({ length: ids.size }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  let volume = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let t = 0; t < triangles; t++) {
    const v = [corner[t * 3]!, corner[t * 3 + 1]!, corner[t * 3 + 2]!];
    for (let i = 0; i < 3; i++) {
      const a = v[i]!;
      const b = v[(i + 1) % 3]!;
      const key = `${a}>${b}`;
      directed.set(key, (directed.get(key) ?? 0) + 1);
      parent[find(a)] = find(b);
    }
    const p = (i: number) => positions.subarray(t * 9 + i * 3, t * 9 + i * 3 + 3);
    const [a, b, c] = [p(0), p(1), p(2)];
    volume +=
      (a[0]! * (b[1]! * c[2]! - b[2]! * c[1]!) -
        a[1]! * (b[0]! * c[2]! - b[2]! * c[0]!) +
        a[2]! * (b[0]! * c[1]! - b[1]! * c[0]!)) /
      6;
    for (const point of [a, b, c]) {
      for (let axis = 0; axis < 3; axis++) {
        min[axis] = Math.min(min[axis]!, point[axis]!);
        max[axis] = Math.max(max[axis]!, point[axis]!);
      }
    }
  }

  let openEdges = 0;
  let flippedEdges = 0;
  for (const [key, count] of directed) {
    const [a, b] = key.split('>');
    const reverse = directed.get(`${b}>${a}`) ?? 0;
    if (count > 1) flippedEdges++;
    else if (reverse !== 1) openEdges++;
  }
  const shells = new Set(Array.from({ length: ids.size }, (_, i) => find(i))).size;
  const sizeMm = [0, 1, 2].map((axis) => max[axis]! - min[axis]!) as [number, number, number];

  const problems: string[] = [];
  if (triangles === 0) problems.push('has no triangles');
  if (openEdges > 0)
    problems.push(`has ${openEdges} open or non-manifold edge(s), so it is not watertight`);
  if (flippedEdges > 0) problems.push(`has ${flippedEdges} edge(s) between flipped faces`);
  if (shells !== 1) problems.push(`is ${shells} separate pieces, not one solid`);
  if (!(volume > 0)) problems.push('has no positive volume (normals may face inwards)');
  const longest = Math.max(...sizeMm);
  if (longest < PRINT_SIZE_MM.min || longest > PRINT_SIZE_MM.max) {
    problems.push(
      `is ${longest.toFixed(0)} mm long; print files should be ${PRINT_SIZE_MM.min}–${PRINT_SIZE_MM.max} mm`,
    );
  }
  return { triangles, sizeMm, volumeMm3: volume, shells, openEdges, flippedEdges, problems };
}

export interface PrintFileResult extends Partial<PrintCheck> {
  creature: string;
  file: string;
  problems: string[];
}

/** Checks every `models.<view>.print` file named in the Creature entries. */
export function checkPrintModels(publicDir: string, content: LoadedContent): PrintFileResult[] {
  const results: PrintFileResult[] = [];
  for (const { creature } of content.creatures) {
    for (const model of [creature.models.life, creature.models.fossil]) {
      if (!model?.print) continue;
      const path = join(publicDir, model.print);
      if (!existsSync(path)) {
        results.push({ creature: creature.id, file: model.print, problems: ['does not exist'] });
        continue;
      }
      try {
        const check = checkPrintMesh(parseBinaryStl(new Uint8Array(readFileSync(path))));
        results.push({ creature: creature.id, file: model.print, ...check });
      } catch (cause) {
        results.push({
          creature: creature.id,
          file: model.print,
          problems: [(cause as Error).message],
        });
      }
    }
  }
  return results;
}
