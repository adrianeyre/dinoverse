/**
 * Builds simple GLB models from boxes and ellipsoids. Used for test fixtures and the self-made
 * placeholder models that stand in until real scanned models arrive (#32).
 *
 * Models face +Z (glTF forward), are authored in metres, and stand with their lowest point on y = 0.
 */
import { Document, NodeIO } from '@gltf-transform/core';

export type Vec3 = [number, number, number];

export interface Shape {
  kind: 'box' | 'ellipsoid';
  /** Centre in metres before normalisation. */
  center: Vec3;
  /** Full extents along x, y, z. */
  size: Vec3;
  /** Rotation about the x axis (pitch) in radians, applied before `yaw`. */
  pitch?: number;
  /** Rotation about the y axis in radians. */
  yaw?: number;
  /** Rotation about the z axis (roll) in radians. */
  roll?: number;
  /** Linear RGB 0–1. */
  color: Vec3;
  roughness?: number;
}

interface Geometry {
  positions: number[];
  normals: number[];
  indices: number[];
}

function boxGeometry(): Geometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  const faces: { n: Vec3; u: Vec3; v: Vec3 }[] = [
    { n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
    { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
    { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] },
    { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
    { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
    { n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
  ];
  for (const { n, u, v } of faces) {
    const start = positions.length / 3;
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ] as const) {
      positions.push(
        (n[0] + a * u[0] + b * v[0]) / 2,
        (n[1] + a * u[1] + b * v[1]) / 2,
        (n[2] + a * u[2] + b * v[2]) / 2,
      );
      normals.push(...n);
    }
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
  }
  return { positions, normals, indices };
}

function ellipsoidGeometry(widthSegments = 16, heightSegments = 10): Geometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let y = 0; y <= heightSegments; y++) {
    const theta = (y / heightSegments) * Math.PI;
    for (let x = 0; x <= widthSegments; x++) {
      const phi = (x / widthSegments) * Math.PI * 2;
      const nx = Math.sin(theta) * Math.sin(phi);
      const ny = Math.cos(theta);
      const nz = Math.sin(theta) * Math.cos(phi);
      positions.push(nx / 2, ny / 2, nz / 2);
      normals.push(nx, ny, nz);
    }
  }
  const row = widthSegments + 1;
  for (let y = 0; y < heightSegments; y++) {
    for (let x = 0; x < widthSegments; x++) {
      const a = y * row + x;
      const b = a + row;
      if (y !== 0) indices.push(a, b, a + 1);
      if (y !== heightSegments - 1) indices.push(a + 1, b, b + 1);
    }
  }
  return { positions, normals, indices };
}

const rotate = (p: Vec3, pitch: number, yaw: number, roll: number): Vec3 => {
  // Roll (z), then pitch (x), then yaw (y).
  let [x, y, z] = p;
  [x, y] = [x * Math.cos(roll) - y * Math.sin(roll), x * Math.sin(roll) + y * Math.cos(roll)];
  [y, z] = [y * Math.cos(pitch) - z * Math.sin(pitch), y * Math.sin(pitch) + z * Math.cos(pitch)];
  [x, z] = [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw)];
  return [x, y, z];
};

function shapeGeometry(shape: Shape): Geometry {
  const base = shape.kind === 'box' ? boxGeometry() : ellipsoidGeometry();
  const { pitch = 0, yaw = 0, roll = 0 } = shape;
  const positions: number[] = [];
  const normals: number[] = [];
  for (let i = 0; i < base.positions.length; i += 3) {
    const scaled: Vec3 = [
      base.positions[i]! * shape.size[0],
      base.positions[i + 1]! * shape.size[1],
      base.positions[i + 2]! * shape.size[2],
    ];
    const [x, y, z] = rotate(scaled, pitch, yaw, roll);
    positions.push(x + shape.center[0], y + shape.center[1], z + shape.center[2]);
    // Normals of a scaled shape: divide by scale, then renormalise.
    const n = rotate(
      [
        base.normals[i]! / shape.size[0],
        base.normals[i + 1]! / shape.size[1],
        base.normals[i + 2]! / shape.size[2],
      ],
      pitch,
      yaw,
      roll,
    );
    const length = Math.hypot(...n) || 1;
    normals.push(n[0] / length, n[1] / length, n[2] / length);
  }
  return { positions, normals, indices: base.indices };
}

export interface BuildOptions {
  /** Uniformly scale so the model's length along z equals this many metres. */
  lengthM?: number;
  /** Move the model so its lowest point sits on y = 0 and it is centred on x and z. Default true. */
  ground?: boolean;
  name?: string;
}

/** Builds a GLB binary from shapes. */
export async function buildGlb(shapes: Shape[], options: BuildOptions = {}): Promise<Uint8Array> {
  const geometries = shapes.map(shapeGeometry);
  const all = geometries.flatMap((g) => g.positions);
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < all.length; i += 3) {
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis]!, all[i + axis]!);
      max[axis] = Math.max(max[axis]!, all[i + axis]!);
    }
  }
  const scale = options.lengthM ? options.lengthM / (max[2] - min[2]) : 1;
  const ground = options.ground ?? true;
  const offset: Vec3 = ground
    ? [-(min[0] + max[0]) / 2, -min[1], -(min[2] + max[2]) / 2]
    : [0, 0, 0];

  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene(options.name ?? 'Scene');
  const root = doc.createNode(options.name ?? 'Model');
  scene.addChild(root);
  const materials = new Map<string, ReturnType<Document['createMaterial']>>();

  geometries.forEach((geometry, index) => {
    const shape = shapes[index]!;
    const key = `${shape.color.join(',')}|${shape.roughness ?? 0.8}`;
    let material = materials.get(key);
    if (!material) {
      material = doc
        .createMaterial(`material-${materials.size}`)
        .setBaseColorFactor([...shape.color, 1])
        .setRoughnessFactor(shape.roughness ?? 0.8)
        .setMetallicFactor(0);
      materials.set(key, material);
    }
    const positions = new Float32Array(geometry.positions.length);
    for (let i = 0; i < geometry.positions.length; i += 3) {
      for (let axis = 0; axis < 3; axis++) {
        positions[i + axis] = (geometry.positions[i + axis]! + offset[axis]!) * scale;
      }
    }
    const primitive = doc
      .createPrimitive()
      .setAttribute(
        'POSITION',
        doc.createAccessor().setType('VEC3').setArray(positions).setBuffer(buffer),
      )
      .setAttribute(
        'NORMAL',
        doc
          .createAccessor()
          .setType('VEC3')
          .setArray(new Float32Array(geometry.normals))
          .setBuffer(buffer),
      )
      .setIndices(
        doc
          .createAccessor()
          .setType('SCALAR')
          .setArray(new Uint16Array(geometry.indices))
          .setBuffer(buffer),
      )
      .setMaterial(material);
    const mesh = doc.createMesh(`part-${index}`).addPrimitive(primitive);
    root.addChild(doc.createNode(`part-${index}`).setMesh(mesh));
  });

  return new NodeIO().writeBinary(doc);
}
