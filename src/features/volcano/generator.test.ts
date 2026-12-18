import { describe, expect, it } from 'vitest';
import { VOLCANO_TYPE_IDS } from '../../data/volcano-params';
import {
  GRID_SIZE,
  buildSurface,
  clampInput,
  dimensions,
  generateVolcanoField,
  triangleCount,
  type GeneratorInput,
} from './generator';
import { volcanoFromType } from './volcano';

const input = (overrides: Partial<GeneratorInput> = {}): GeneratorInput => ({
  type: 'stratovolcano',
  height: 70,
  slope: 60,
  craterSize: 30,
  vents: 2,
  rock: 'basalt',
  snowCap: true,
  seed: 1234,
  generatorVersion: 1,
  ...overrides,
});

describe('Volcano generator (V-M2)', () => {
  it('gives identical vertices for the same input', () => {
    const a = buildSurface(generateVolcanoField(input()), 'low');
    const b = buildSurface(generateVolcanoField(input()), 'low');
    expect(a.positions).toEqual(b.positions);
    expect(a.normals).toEqual(b.normals);
    expect(a.indices).toEqual(b.indices);
  });

  it('gives a different mountain for a different seed', () => {
    const a = buildSurface(generateVolcanoField(input()), 'low');
    const b = buildSurface(generateVolcanoField(input({ seed: 99 })), 'low');
    expect(a.positions).not.toEqual(b.positions);
  });

  it('clamps out-of-range parameters to their bounds', () => {
    expect(
      clampInput({
        ...input(),
        height: 500,
        slope: -20,
        craterSize: 3.6,
        vents: 12,
        seed: -5,
        generatorVersion: 99,
        type: 'volcano-of-doom' as never,
        rock: 'cheese' as never,
      }),
    ).toEqual({
      type: 'stratovolcano',
      height: 100,
      slope: 0,
      craterSize: 4,
      vents: 5,
      rock: 'basalt',
      snowCap: true,
      seed: 0,
      generatorVersion: 1,
    });
    const wild = generateVolcanoField({ ...input(), height: 1e9, vents: -3 });
    const tame = generateVolcanoField({ ...input(), height: 100, vents: 1 });
    expect(wild.height).toBe(tame.height);
    expect(wild.vents).toHaveLength(1);
    expect(Number.isFinite(wild.heightAt(0, 0))).toBe(true);
  });

  it('makes each Volcano type clearly different with its own defaults', () => {
    const shapes = VOLCANO_TYPE_IDS.map((type) => {
      const field = generateVolcanoField(volcanoFromType(type, 7));
      const summit = field.heightAt(0, 0);
      return {
        type,
        height: Math.round(field.height),
        radius: Math.round(field.baseRadius),
        crater: field.crater ? Math.round(field.crater.radius) : 0,
        summit: Math.round(summit),
        vents: field.vents.length,
        stretch: field.stretch,
      };
    });
    // No two types share the same overall shape.
    const keys = shapes.map((s) => `${s.height}/${s.radius}/${s.crater}/${s.vents}/${s.stretch}`);
    expect(new Set(keys).size).toBe(VOLCANO_TYPE_IDS.length);
    const byType = Object.fromEntries(shapes.map((s) => [s.type, s]));
    // A stratovolcano is the tallest; a shield is wide and low; a caldera has the widest crater;
    // a lava dome has no crater; a fissure is stretched into a long ridge.
    expect(Math.max(...shapes.map((s) => s.height))).toBe(byType.stratovolcano!.height);
    expect(byType.shield!.radius / byType.shield!.height).toBeGreaterThan(2.5);
    expect(byType['cinder-cone']!.radius).toBeLessThan(byType.shield!.radius);
    expect(Math.max(...shapes.map((s) => s.crater))).toBe(byType.caldera!.crater);
    expect(byType['lava-dome']!.crater).toBe(0);
    expect(byType.fissure!.stretch).toBeGreaterThan(0);
    expect(byType.fissure!.vents).toBeGreaterThan(1);
  });

  it('has a crater that dips below the rim', () => {
    const field = generateVolcanoField(volcanoFromType('cinder-cone', 3));
    expect(field.crater).not.toBeNull();
    expect(field.crater!.floorY).toBeLessThan(field.crater!.rimY);
    expect(field.heightAt(0, 0)).toBeLessThan(field.crater!.rimY);
  });

  it('follows the quality tiers: about 250k triangles on high and 60k on low', () => {
    expect(triangleCount('high')).toBeGreaterThan(240_000);
    expect(triangleCount('high')).toBeLessThan(260_000);
    expect(triangleCount('low')).toBeGreaterThan(55_000);
    expect(triangleCount('low')).toBeLessThan(65_000);
    const surface = buildSurface(generateVolcanoField(input()), 'low');
    expect(surface.indices.length / 3).toBe(triangleCount('low'));
    expect(surface.positions.length / 3).toBe(GRID_SIZE.low ** 2);
  });

  it('rebuilds the high-quality mesh quickly enough to feel live', () => {
    // The page budget is 100 ms on a desktop; CI machines are slower, so allow some headroom.
    buildSurface(generateVolcanoField(input()), 'high');
    const start = performance.now();
    buildSurface(generateVolcanoField(input({ seed: 77 })), 'high');
    expect(performance.now() - start).toBeLessThan(400);
  });

  it('keeps the base inside the generated land', () => {
    for (const type of VOLCANO_TYPE_IDS) {
      const { baseRadius } = dimensions(type, { height: 100, slope: 0 });
      expect(baseRadius).toBeLessThan(64);
    }
  });
});
