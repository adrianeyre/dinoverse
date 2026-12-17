/**
 * CI gate 3: AR scale and AR file check (PRD AR6, §8.10.4, §8.10.5, ADR 0005; #92).
 *
 * AR models face +Z (the glTF forward axis) and are authored in metres, so a Creature's length is
 * its bounding-box extent along z. The model's lowest point must sit on y = 0 (feet on the floor).
 * Every Hero set Creature needs a Life AR model, and every AR file must suit phones and the
 * platform viewers: under 5 MB, at most 100k triangles, and no compression or texture extension
 * that Scene Viewer, Quick Look (via the USDZ made on the device) or WebXR can't read.
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO, Primitive, getBounds, type Scene } from '@gltf-transform/core';
import { TABLE_TOP_LENGTH_M, tableTopScale } from '../../src/features/ar/ar-support.ts';
import type { LoadedContent } from './content.ts';

/** Allowed difference between measured and recorded length. */
export const LENGTH_TOLERANCE = 0.05;
/** Allowed distance of the lowest point from y = 0, in metres. */
export const GROUND_TOLERANCE_M = 0.02;

export { TABLE_TOP_LENGTH_M };

/** The tag that marks a Creature as one of the Hero set (GLOSSARY). */
export const HERO_TAG = 'hero';

/** AR file limits for phones (PRD §8.10.5). 50k–100k triangles is a target, not a minimum. */
export interface ArLimits {
  maxBytes: number;
  maxTriangles: number;
}
export const AR_LIMITS: ArLimits = { maxBytes: 5_000_000, maxTriangles: 100_000 };

/**
 * glTF extensions that at least one platform viewer can't read (PRD §8.10.5): Scene Viewer, the
 * USDZ made on the device for Quick Look, or model-viewer without its decoders (which Dinoverse
 * doesn't ship, ADR 0004). AR files must be plain glTF with PNG or JPEG textures.
 */
export const UNSUPPORTED_AR_EXTENSIONS = [
  'KHR_draco_mesh_compression',
  'EXT_meshopt_compression',
  'KHR_meshopt_compression',
  'KHR_texture_basisu',
  'EXT_texture_webp',
  'EXT_texture_avif',
  'KHR_mesh_quantization',
] as const;

export interface ArMeasurement {
  lengthM: number;
  minY: number;
  bytes: number;
  triangles: number;
  animations: number;
  /** `extensionsUsed` and `extensionsRequired`, read straight from the GLB's JSON. */
  extensions: string[];
}

/** Reads the JSON chunk of a GLB, so extensions are seen even if a reader would drop them. */
export function glbJson(bytes: Uint8Array): {
  extensionsUsed?: string[];
  extensionsRequired?: string[];
} {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) {
    throw new Error('is not a GLB file');
  }
  const length = view.getUint32(12, true);
  if (view.getUint32(16, true) !== 0x4e4f534a) throw new Error('has no JSON chunk');
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + length)));
}

/** Triangles drawn by a scene, counting each time a mesh is used. */
function countTriangles(scene: Scene): number {
  let triangles = 0;
  scene.traverse((node) => {
    for (const primitive of node.getMesh()?.listPrimitives() ?? []) {
      const count =
        primitive.getIndices()?.getCount() ?? primitive.getAttribute('POSITION')?.getCount() ?? 0;
      const mode = primitive.getMode();
      if (mode === Primitive.Mode.TRIANGLES) triangles += Math.floor(count / 3);
      else if (mode === Primitive.Mode.TRIANGLE_STRIP || mode === Primitive.Mode.TRIANGLE_FAN) {
        triangles += Math.max(0, count - 2);
      }
    }
  });
  return triangles;
}

export async function measureGlb(path: string): Promise<ArMeasurement> {
  const bytes = new Uint8Array(readFileSync(path));
  const json = glbJson(bytes);
  const doc = await new NodeIO().readBinary(bytes);
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  if (!scene) throw new Error('has no scene');
  const { min, max } = getBounds(scene);
  return {
    lengthM: max[2] - min[2],
    minY: min[1],
    bytes: statSync(path).size,
    triangles: countTriangles(scene),
    animations: doc.getRoot().listAnimations().length,
    extensions: [...new Set([...(json.extensionsUsed ?? []), ...(json.extensionsRequired ?? [])])],
  };
}

/** Problems with an AR file's size, triangle count or extensions (§8.10.5). */
export function arFileProblems(
  measured: Pick<ArMeasurement, 'bytes' | 'triangles' | 'extensions'>,
  limits: ArLimits = AR_LIMITS,
): string[] {
  const problems: string[] = [];
  if (measured.bytes > limits.maxBytes) {
    problems.push(
      `file is ${(measured.bytes / 1e6).toFixed(2)} MB, over the ${limits.maxBytes / 1e6} MB AR limit`,
    );
  }
  if (measured.triangles > limits.maxTriangles) {
    problems.push(
      `has ${measured.triangles} triangles, over the ${limits.maxTriangles} AR limit for phones`,
    );
  }
  const unsupported = measured.extensions.filter((name) =>
    (UNSUPPORTED_AR_EXTENSIONS as readonly string[]).includes(name),
  );
  if (unsupported.length > 0) {
    problems.push(
      `uses ${unsupported.join(', ')}, which platform AR viewers can't read (use plain glTF with PNG or JPEG textures)`,
    );
  }
  return problems;
}

export interface ArCheckResult {
  creature: string;
  view: 'life' | 'fossil';
  file: string;
  expectedM: number;
  measuredM?: number;
  differencePct?: number;
  minY?: number;
  /** The scale the launcher uses for Table-top size (PRD AR7). */
  tableTopScale: number;
  /** How long the Creature is in AR at Table-top size: measured length × tableTopScale. */
  tableTopM?: number;
  bytes?: number;
  triangles?: number;
  animations?: number;
  extensions?: string[];
  problems: string[];
}

export async function checkArScale(
  publicDir: string,
  content: LoadedContent,
  limits: ArLimits = AR_LIMITS,
): Promise<ArCheckResult[]> {
  const results: ArCheckResult[] = [];
  for (const { creature } of content.creatures) {
    if (creature.tags.includes(HERO_TAG) && !creature.ar?.life) {
      results.push({
        creature: creature.id,
        view: 'life',
        file: '',
        expectedM: creature.size.lengthM,
        tableTopScale: 1,
        problems: ['is in the Hero set but has no ar.life AR model'],
      });
    }
    for (const view of ['life', 'fossil'] as const) {
      const ar = creature.ar?.[view];
      if (!ar) continue;
      const expectedM = creature.size.lengthM;
      const result: ArCheckResult = {
        creature: creature.id,
        view,
        file: ar.glb,
        expectedM,
        tableTopScale: tableTopScale(ar, expectedM),
        problems: [],
      };
      results.push(result);
      const path = join(publicDir, ar.glb);
      if (!existsSync(path)) {
        result.problems.push(`AR model public/${ar.glb} does not exist`);
        continue;
      }
      try {
        const measured = await measureGlb(path);
        const { lengthM, minY } = measured;
        Object.assign(result, {
          bytes: measured.bytes,
          triangles: measured.triangles,
          animations: measured.animations,
          extensions: measured.extensions,
        });
        result.measuredM = lengthM;
        result.minY = minY;
        result.tableTopM = lengthM * result.tableTopScale;
        result.differencePct = ((lengthM - expectedM) / expectedM) * 100;
        if (Math.abs(result.differencePct) > LENGTH_TOLERANCE * 100) {
          result.problems.push(
            `length is ${lengthM.toFixed(2)} m but size.lengthM is ${expectedM} m ` +
              `(${result.differencePct > 0 ? '+' : ''}${result.differencePct.toFixed(1)}%, allowed ±${LENGTH_TOLERANCE * 100}%)`,
          );
        }
        if (Math.abs(minY) > GROUND_TOLERANCE_M) {
          result.problems.push(
            `lowest point is at y = ${minY.toFixed(3)} m, not on the floor (y = 0 ± ${GROUND_TOLERANCE_M} m)`,
          );
        }
        result.problems.push(...arFileProblems(measured, limits));
      } catch (cause) {
        result.problems.push(`could not be read (${(cause as Error).message})`);
      }
    }
  }
  return results;
}
