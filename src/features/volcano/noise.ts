/**
 * Seeded, deterministic noise for the Volcano generator (ADR 0008). Pure arithmetic with no
 * Math.random, so the same seed always gives the same mountain on every device.
 */

/** A small, fast seeded random number generator (mulberry32), returning 0 ≤ n < 1. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Mixes a seed with a label, so each use of noise (ridges, detail, vents...) differs. */
export function subSeed(seed: number, label: string): number {
  let hash = (2166136261 ^ seed) >>> 0;
  for (let i = 0; i < label.length; i++) hash = Math.imul(hash ^ label.charCodeAt(i), 16777619);
  return hash >>> 0;
}

const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/** 2D gradient (Perlin) noise from a seed, roughly in -1..1. */
export function perlin2(seed: number): (x: number, y: number) => number {
  const random = seededRandom(seed);
  const perm = new Uint8Array(512);
  const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [p[i], p[j]] = [p[j]!, p[i]!];
  }
  for (let i = 0; i < 512; i++) perm[i] = p[i & 255]!;
  const gx = new Float32Array(256);
  const gy = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const angle = random() * Math.PI * 2;
    gx[i] = Math.cos(angle);
    gy[i] = Math.sin(angle);
  }
  return (x, y) => {
    const xf = Math.floor(x);
    const yf = Math.floor(y);
    const xi = xf & 255;
    const yi = yf & 255;
    const dx = x - xf;
    const dy = y - yf;
    const corner = (cx: number, cy: number) => {
      const g = perm[perm[xi + cx]! + yi + cy]!;
      return gx[g]! * (dx - cx) + gy[g]! * (dy - cy);
    };
    const u = fade(dx);
    const v = fade(dy);
    const a = corner(0, 0) + u * (corner(1, 0) - corner(0, 0));
    const b = corner(0, 1) + u * (corner(1, 1) - corner(0, 1));
    return (a + v * (b - a)) * 1.41;
  };
}

/** Fractal noise: `octaves` layers of `noise`, each twice as fine and half as strong. */
export function fbm(
  noise: (x: number, y: number) => number,
  x: number,
  y: number,
  octaves: number,
): number {
  let sum = 0;
  let amplitude = 0.5;
  let frequency = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amplitude * noise(x * frequency, y * frequency);
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return sum;
}
