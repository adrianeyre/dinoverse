import { describe, expect, it } from 'vitest';
import { ERUPTION_STYLES } from '../../data/volcano-params';
import {
  BURST_INTERVAL_S,
  EruptionSim,
  GLOW_FADE_S,
  GLOW_RISE_S,
  PARTICLE_CAPS,
  STILL_PLUME_SPRITES,
  burstGlow,
  particleCaps,
} from './eruption';
import { generateVolcanoField } from './generator';
import { volcanoFromType } from './volcano';

const field = generateVolcanoField(volcanoFromType('stratovolcano', 2));

const run = (sim: EruptionSim, seconds: number, fps = 60) => {
  let max = { blobs: 0, bombs: 0, ash: 0 };
  for (let t = 0; t < seconds; t += 1 / fps) {
    sim.step(1 / fps);
    max = {
      blobs: Math.max(max.blobs, sim.blobs.count),
      bombs: Math.max(max.bombs, sim.bombs.count),
      ash: Math.max(max.ash, sim.ash.count),
    };
  }
  return max;
};

describe('eruptions (V-M4, V-M7)', () => {
  it('caps particles lower in the low tier than the high tier', () => {
    for (const style of ERUPTION_STYLES) {
      const high = PARTICLE_CAPS.high[style];
      const low = PARTICLE_CAPS.low[style];
      expect(low.blobs + low.bombs + low.ash).toBeLessThan(high.blobs + high.bombs + high.ash);
      expect(low.blobs).toBeLessThanOrEqual(high.blobs);
      expect(low.bombs).toBeLessThanOrEqual(high.bombs);
      expect(low.ash).toBeLessThanOrEqual(high.ash);
    }
  });

  it.each(['high', 'low'] as const)('never goes over the %s caps, whatever the style', (tier) => {
    for (const style of ERUPTION_STYLES) {
      const sim = new EruptionSim(field, { style, tier, reducedMotion: false, seed: 1 });
      const max = run(sim, 20);
      const caps = PARTICLE_CAPS[tier][style];
      expect(max.blobs).toBeLessThanOrEqual(caps.blobs);
      expect(max.bombs).toBeLessThanOrEqual(caps.bombs);
      expect(max.ash).toBeLessThanOrEqual(caps.ash);
    }
  });

  it('makes the three styles clearly different', () => {
    const counts = Object.fromEntries(
      ERUPTION_STYLES.map((style) => {
        const sim = new EruptionSim(field, { style, tier: 'high', reducedMotion: false, seed: 1 });
        return [style, { ...run(sim, 6), bursts: sim.bursts }];
      }),
    );
    expect(counts.ooze!.bombs + counts.ooze!.ash).toBe(0);
    expect(counts.fountain!.blobs).toBeGreaterThan(counts.ooze!.blobs * 5);
    expect(counts.fountain!.bombs).toBe(0);
    expect(counts.explosive!.bombs).toBeGreaterThan(0);
    expect(counts.explosive!.ash).toBeGreaterThan(counts.fountain!.ash);
    expect(counts.explosive!.bursts).toBeGreaterThanOrEqual(2);
  });

  it('lands lava bombs on the ground and splashes', () => {
    const sim = new EruptionSim(field, {
      style: 'explosive',
      tier: 'high',
      reducedMotion: false,
      seed: 3,
    });
    run(sim, 0.1);
    const thrown = sim.bombs.count;
    expect(thrown).toBeGreaterThan(0);
    run(sim, BURST_INTERVAL_S - 0.2);
    // Bombs come down (and splash into blobs) before the next burst.
    expect(sim.bombs.count).toBeLessThan(thrown);
    expect(sim.blobs.count).toBeGreaterThan(0);
  });

  it('ash rises and drifts', () => {
    const sim = new EruptionSim(field, {
      style: 'explosive',
      tier: 'low',
      reducedMotion: false,
      seed: 4,
    });
    run(sim, 3);
    const ys = Array.from({ length: sim.ash.count }, (_, i) => sim.ash.position[i * 3 + 1]!);
    expect(Math.max(...ys)).toBeGreaterThan(field.vents[0]!.y + 5);
  });

  it('never flashes: at most one swelling glow every few seconds (WCAG 2.3.1)', () => {
    expect(1 / BURST_INTERVAL_S).toBeLessThan(3);
    expect(GLOW_RISE_S + GLOW_FADE_S).toBeLessThan(BURST_INTERVAL_S);
    // The glow changes smoothly: no jump bigger than a small step between 60 fps frames.
    let previous = burstGlow(0);
    for (let t = 0; t < BURST_INTERVAL_S; t += 1 / 60) {
      const glow = burstGlow(t);
      expect(Math.abs(glow - previous)).toBeLessThan(0.08);
      previous = glow;
    }
  });

  it('has no particle bursts under reduced motion, only a still plume of ash', () => {
    for (const style of ERUPTION_STYLES) {
      const caps = particleCaps('high', style, true);
      expect(caps.blobs + caps.bombs).toBe(0);
    }
    const sim = new EruptionSim(field, {
      style: 'explosive',
      tier: 'high',
      reducedMotion: true,
      seed: 5,
    });
    expect(sim.ash.count).toBe(STILL_PLUME_SPRITES);
    const before = sim.ash.position.slice();
    run(sim, 5);
    expect(sim.ash.position).toEqual(before);
    expect(sim.bursts).toBe(0);
    expect(sim.glow).toBe(0);
  });
});
