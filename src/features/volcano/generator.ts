/**
 * The seeded procedural Volcano generator (V-M2, ADR 0008). Pure and deterministic: the same
 * parameters and seed always give exactly the same surface, so a saved Volcano is only its
 * parameters. Nothing here imports three.js; `volcano-mesh.ts` turns the result into geometry.
 *
 * The surface is a heightfield. A profile for the Volcano type (cone, concave, shield, dome...)
 * is shaped by the height, slope and crater options, then given radial ridges and gullies,
 * parasitic vents and seeded noise.
 */
import {
  clampParams,
  type VolcanoParams,
  type VolcanoShape,
  type VolcanoTypeId,
} from '../../data/volcano-params';
import { fbm, perlin2, seededRandom, subSeed } from './noise';

/** The generator's input (V-M2): shape, rock, snow cap, seed and generator version. */
export type GeneratorInput = Pick<
  VolcanoParams,
  | 'type'
  | 'height'
  | 'slope'
  | 'craterSize'
  | 'vents'
  | 'rock'
  | 'snowCap'
  | 'seed'
  | 'generatorVersion'
>;

/** Half the width of the square of land that is generated, in scene units. */
export const WORLD_HALF_SIZE = 64;
/** The sea's height in the island setting. The plain ground lies just below it. */
export const SEA_LEVEL = 0.9;
/** The land's height at the edge of the generated square, where the far ground takes over. */
export const EDGE_LEVEL = -0.3;
/** How high the apron of land round the Volcano's foot rises: above the sea, so there is a beach. */
const APRON_HEIGHT = 1.9;

export type QualityTier = 'high' | 'low';

/**
 * Vertices along each side of the grid. (n - 1)² × 2 triangles: about 250k on high and 60k on
 * low (ADR 0008).
 */
export const GRID_SIZE: Record<QualityTier, number> = { high: 354, low: 174 };

export const triangleCount = (tier: QualityTier) => 2 * (GRID_SIZE[tier] - 1) ** 2;

type Profile = (t: number) => number;

interface TypeShape {
  /** The side profile from the summit (t = 0) to the foot (t = 1), from 1 down to 0. */
  profile: Profile;
  /** How tall this type is at the same Height setting. */
  heightScale: number;
  /** How wide the crater can be, as a fraction of the base radius. */
  craterMax: number;
  /** How much of the crater floor is flat. */
  craterFloor: number;
  /** Stretch along x: fissures are long ridges. */
  stretch: number;
  /** Strength of the ridges and gullies. */
  gullies: number;
}

const concave = (k: number): Profile => {
  const end = Math.exp(-k);
  return (t) => (Math.exp(-k * t) - end) / (1 - end);
};

const TYPES: Record<VolcanoTypeId, TypeShape> = {
  shield: {
    profile: (t) => 1 - t ** 1.7,
    heightScale: 0.75,
    craterMax: 0.3,
    craterFloor: 0.55,
    stretch: 0,
    gullies: 0.5,
  },
  stratovolcano: {
    profile: concave(2.6),
    heightScale: 1,
    craterMax: 0.32,
    craterFloor: 0.2,
    stretch: 0,
    gullies: 1,
  },
  'cinder-cone': {
    profile: (t) => 1 - t,
    heightScale: 0.7,
    craterMax: 0.45,
    craterFloor: 0.15,
    stretch: 0,
    gullies: 0.35,
  },
  caldera: {
    profile: concave(1.8),
    heightScale: 0.85,
    craterMax: 0.62,
    craterFloor: 0.75,
    stretch: 0,
    gullies: 0.8,
  },
  'lava-dome': {
    profile: (t) => Math.max(0, 1 - t ** 3) ** 0.55,
    heightScale: 0.75,
    craterMax: 0.3,
    craterFloor: 0.3,
    stretch: 0,
    gullies: 0.45,
  },
  fissure: {
    profile: (t) => 1 - t ** 1.5,
    heightScale: 0.6,
    craterMax: 0.35,
    craterFloor: 0.5,
    stretch: 1.6,
    gullies: 0.4,
  },
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/** A vent: where lava comes out. `radius` is its crater's radius (small when it has none). */
export interface Vent {
  x: number;
  y: number;
  z: number;
  radius: number;
  /** True for the main summit vent. */
  main: boolean;
}

export interface Crater {
  radius: number;
  /** Height of the crater rim and floor. */
  rimY: number;
  floorY: number;
}

/** The generated Volcano surface: a height function and its landmarks. */
export interface VolcanoField {
  input: GeneratorInput;
  /** Peak height and base radius in scene units. */
  height: number;
  baseRadius: number;
  /** Stretch along x (fissures). */
  stretch: number;
  crater: Crater | null;
  vents: Vent[];
  /** The height of the snow line, when the snow cap is on. */
  snowLine: number;
  /** The surface height at any point. */
  heightAt: (x: number, z: number) => number;
  /** How far (0 = summit, 1 = foot of the Volcano) a point is up its slope. */
  slopeFraction: (x: number, z: number) => number;
}

/** Clamps the input to the generator's bounds, so out-of-range values can never break it. */
export function clampInput(input: Partial<GeneratorInput>): GeneratorInput {
  const params = clampParams(input);
  return {
    type: params.type,
    height: params.height,
    slope: params.slope,
    craterSize: params.craterSize,
    vents: params.vents,
    rock: params.rock,
    snowCap: params.snowCap,
    seed: params.seed,
    generatorVersion: params.generatorVersion,
  };
}

/** The peak height and base radius for a shape, before noise. */
export function dimensions(type: VolcanoTypeId, shape: Pick<VolcanoShape, 'height' | 'slope'>) {
  const kind = TYPES[type];
  const height = (6 + (shape.height / 100) * 34) * kind.heightScale + 2;
  // The Slope setting is the average angle of the flanks, from 6° to 42°.
  const angle = (lerp(6, 42, shape.slope / 100) * Math.PI) / 180;
  const limit = WORLD_HALF_SIZE * (kind.stretch ? 0.8 / (1 + kind.stretch) : 0.82);
  const baseRadius = Math.min(limit, Math.max(9, (height * 0.85) / Math.tan(angle)));
  return { height, baseRadius };
}

/** Builds the Volcano's surface from its parameters. Out-of-range values are clamped first. */
export function generateVolcanoField(rawInput: Partial<GeneratorInput>): VolcanoField {
  const input = clampInput(rawInput);
  const kind = TYPES[input.type];
  const { height: peak, baseRadius } = dimensions(input.type, input);
  const random = seededRandom(subSeed(input.seed, 'layout'));
  const ridges = perlin2(subSeed(input.seed, 'ridges'));
  const detail = perlin2(subSeed(input.seed, 'detail'));
  const ground = perlin2(subSeed(input.seed, 'ground'));
  const stretch = kind.stretch;

  // The crater. Size 0 means none (a lava dome's usual look).
  const craterFraction = (input.craterSize / 100) * kind.craterMax;
  const hasCrater = input.craterSize > 0;
  const craterRadius = Math.max(0.6, craterFraction * baseRadius);
  const craterT = craterRadius / baseRadius;
  const rimY = peak * kind.profile(Math.min(1, craterT));
  const craterDepth = hasCrater ? Math.min(rimY * 0.55, craterRadius * 0.7) : 0;

  /** Distance from the summit, stretched along x for fissures. */
  const radial = (x: number, z: number) => Math.hypot(x / (1 + stretch), z);

  // Parasitic vents: small cones on the flanks, or for a fissure, more vents along its crack.
  interface Cone {
    x: number;
    z: number;
    height: number;
    radius: number;
    crater: number;
  }
  const cones: Cone[] = [];
  const extraVents = input.vents - 1;
  const startAngle = random() * Math.PI * 2;
  for (let i = 0; i < extraVents; i++) {
    if (stretch) {
      // Along the crack, alternating either side of the main vent.
      const side = i % 2 === 0 ? 1 : -1;
      const step = Math.floor(i / 2) + 1;
      const along = side * step * craterRadius * 1.6 * (1 + stretch) * 0.5;
      cones.push({ x: along, z: (random() - 0.5) * 0.6, height: 0, radius: 0, crater: 0 });
      continue;
    }
    const angle = startAngle + (i / Math.max(1, extraVents)) * Math.PI * 2 + (random() - 0.5);
    const distance = lerp(0.38, 0.58, random()) * baseRadius;
    const radius = baseRadius * lerp(0.12, 0.17, random());
    cones.push({
      x: Math.cos(angle) * distance,
      z: Math.sin(angle) * distance,
      height: peak * lerp(0.1, 0.16, random()),
      radius,
      crater: radius * 0.32,
    });
  }

  const baseHeight = (x: number, z: number) => {
    const r = radial(x, z);
    const t = r / baseRadius;
    // The volcano body, softened into the ground at its foot.
    let h: number;
    if (t >= 1.08) {
      h = 0;
    } else {
      const body = peak * kind.profile(Math.min(1, t));
      const foot = smoothstep(1.08, 0.9, t);
      h = body * foot;
    }
    // The crater: a bowl inside the rim, with a little lip.
    if (hasCrater) {
      if (r < craterRadius) {
        const u = r / craterRadius;
        const bowl = 1 - smoothstep(kind.craterFloor, 1, u);
        h = rimY - craterDepth * bowl;
      } else {
        const lip = Math.exp(-(((r - craterRadius) / (craterRadius * 0.35 + 0.8)) ** 2));
        h += craterDepth * 0.12 * lip;
      }
    }
    // Ridges and gullies running down the flanks. Strongest mid-slope, none at the summit or foot.
    if (t < 1.1) {
      const angle = Math.atan2(z, x / (1 + stretch));
      const band = smoothstep(craterT * 0.9, craterT + 0.2, t) * smoothstep(1.1, 0.6, t);
      if (band > 0) {
        const spokes = 2.4;
        const n = fbm(
          ridges,
          Math.cos(angle) * spokes + t * 0.9,
          Math.sin(angle) * spokes - t * 0.7,
          3,
        );
        const ridged = 1 - Math.abs(n) * 2;
        h += band * kind.gullies * peak * 0.07 * (ridged * ridged - 0.45);
      }
    }
    // Parasitic cones.
    for (const cone of cones) {
      if (!cone.radius) continue;
      const d = Math.hypot(x - cone.x, z - cone.z);
      if (d >= cone.radius) continue;
      const u = d / cone.radius;
      let bump = cone.height * (1 - u) ** 1.3;
      if (d < cone.crater) bump -= cone.height * 0.4 * (1 - d / cone.crater) ** 2;
      h += bump;
    }
    return h;
  };

  const heightAt = (x: number, z: number) => {
    let h = baseHeight(x, z);
    const t = radial(x, z) / baseRadius;
    // Rocky detail on the mountain, rolling ground beyond it.
    const rocky = smoothstep(1.25, 0.85, t);
    h += rocky * peak * 0.018 * fbm(detail, x * 0.11, z * 0.11, 4);
    h += 0.35 * fbm(detail, x * 0.55, z * 0.55, 2) * rocky;
    const rolling = 0.45 * fbm(ground, x * 0.035, z * 0.035, 3);
    // A gentle apron round the foot: a beach on the island, a clearing elsewhere.
    const apron = APRON_HEIGHT * smoothstep(1.6, 1.05, t);
    // The plain ground lies just under sea level, so in the island setting the sea covers it.
    const surface = h + apron + (1 - rocky) * (rolling - 0.25) + rocky * Math.max(0, rolling) * 0.5;
    // Towards the edge of the generated square the land settles to one level, so it meets the
    // far ground (or the open sea) without a visible edge.
    const edge = smoothstep(WORLD_HALF_SIZE * 0.8, WORLD_HALF_SIZE * 0.98, Math.hypot(x, z));
    return surface + (EDGE_LEVEL - surface) * edge;
  };

  const slopeFraction = (x: number, z: number) => radial(x, z) / baseRadius;

  // Vents with their final heights. The main vent sits on the crater floor (or the dome's top).
  const vents: Vent[] = [
    {
      x: 0,
      z: 0,
      y: 0,
      radius: hasCrater ? craterRadius : Math.max(1.2, baseRadius * 0.06),
      main: true,
    },
    ...cones.map((cone) => ({
      x: cone.x,
      z: cone.z,
      y: 0,
      radius: cone.radius ? cone.crater : Math.max(1, craterRadius * 0.6),
      main: false,
    })),
  ].map((vent) => ({ ...vent, y: heightAt(vent.x, vent.z) }));

  const crater: Crater | null = hasCrater
    ? { radius: craterRadius, rimY, floorY: rimY - craterDepth }
    : null;

  return {
    input,
    height: peak,
    baseRadius,
    stretch,
    crater,
    vents,
    snowLine: Math.max(peak * 0.62, 4),
    heightAt,
    slopeFraction,
  };
}

/** The surface steepness at a point: 0 for flat, about 1 for 45°. */
export function steepness(field: VolcanoField, x: number, z: number, step = 0.4): number {
  const dx = field.heightAt(x + step, z) - field.heightAt(x - step, z);
  const dz = field.heightAt(x, z + step) - field.heightAt(x, z - step);
  return Math.hypot(dx, dz) / (2 * step);
}

export interface VolcanoSurface {
  /** Vertices along each side. */
  size: number;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  /** 1 on the Volcano, fading to 0 on the plain ground around it. */
  rock: Float32Array;
  indices: Uint32Array;
}

/** Scene units per texture tile. */
export const TEXTURE_TILE = 14;

/** Samples the surface on a square grid: the vertex data for the Volcano's mesh. */
export function buildSurface(field: VolcanoField, tier: QualityTier): VolcanoSurface {
  const size = GRID_SIZE[tier];
  const count = size * size;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const rock = new Float32Array(count);
  const heights = new Float32Array(count);
  const spacing = (WORLD_HALF_SIZE * 2) / (size - 1);

  for (let row = 0; row < size; row++) {
    const z = -WORLD_HALF_SIZE + row * spacing;
    for (let col = 0; col < size; col++) {
      const x = -WORLD_HALF_SIZE + col * spacing;
      const i = row * size + col;
      const y = field.heightAt(x, z);
      heights[i] = y;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      uvs[i * 2] = x / TEXTURE_TILE;
      uvs[i * 2 + 1] = z / TEXTURE_TILE;
      rock[i] = smoothstep(1.2, 0.92, field.slopeFraction(x, z));
    }
  }

  // Normals from the grid by central differences (cheap, and identical every time).
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      const i = row * size + col;
      const left = heights[row * size + Math.max(0, col - 1)]!;
      const right = heights[row * size + Math.min(size - 1, col + 1)]!;
      const down = heights[Math.max(0, row - 1) * size + col]!;
      const up = heights[Math.min(size - 1, row + 1) * size + col]!;
      const nx = (left - right) / (spacing * (col > 0 && col < size - 1 ? 2 : 1));
      const nz = (down - up) / (spacing * (row > 0 && row < size - 1 ? 2 : 1));
      const length = Math.hypot(nx, 1, nz);
      normals[i * 3] = nx / length;
      normals[i * 3 + 1] = 1 / length;
      normals[i * 3 + 2] = nz / length;
    }
  }

  const indices = new Uint32Array((size - 1) * (size - 1) * 6);
  let k = 0;
  for (let row = 0; row < size - 1; row++) {
    for (let col = 0; col < size - 1; col++) {
      const a = row * size + col;
      const b = a + 1;
      const c = a + size;
      const d = c + 1;
      indices[k++] = a;
      indices[k++] = c;
      indices[k++] = b;
      indices[k++] = b;
      indices[k++] = c;
      indices[k++] = d;
    }
  }

  return { size, positions, normals, uvs, rock, indices };
}
