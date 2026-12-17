/**
 * Eruptions (V-M4, V-M7): a pure particle simulation for the three eruption styles, with counts
 * capped by the performance mode (ADR 0008). The scene draws the particles with instancing.
 *
 * - Gentle oozing: a few slow bubbles in the vents.
 * - Lava fountain: glowing blobs thrown up from each vent, falling back and splashing.
 * - Explosive: bursts every few seconds of lava bombs that arc and splash, under a rising,
 *   drifting ash cloud.
 *
 * Nothing flashes: bursts come at most once every BURST_INTERVAL_S seconds, and their glow rises
 * and fades smoothly (WCAG 2.3.1). There is no camera shake.
 */
import type { EruptionStyle } from '../../data/volcano-params';
import type { QualityTier, VolcanoField } from './generator';
import { seededRandom } from './noise';

export interface ParticleCaps {
  /** Glowing lava blobs: bubbles, fountain drops and splashes. */
  blobs: number;
  /** Lava bombs from explosive bursts. */
  bombs: number;
  /** Soft ash sprites. */
  ash: number;
}

const NONE: ParticleCaps = { blobs: 0, bombs: 0, ash: 0 };

/** The most particles each style may have alive at once, per quality tier. */
export const PARTICLE_CAPS: Record<QualityTier, Record<EruptionStyle, ParticleCaps>> = {
  high: {
    ooze: { blobs: 60, bombs: 0, ash: 0 },
    fountain: { blobs: 1400, bombs: 0, ash: 60 },
    explosive: { blobs: 500, bombs: 160, ash: 420 },
  },
  low: {
    ooze: { blobs: 24, bombs: 0, ash: 0 },
    fountain: { blobs: 450, bombs: 0, ash: 20 },
    explosive: { blobs: 160, bombs: 50, ash: 140 },
  },
};

/** The caps for a style; under reduced motion there are no bursts at all, only a still plume. */
export function particleCaps(
  tier: QualityTier,
  style: EruptionStyle,
  reducedMotion: boolean,
): ParticleCaps {
  if (reducedMotion) return { ...NONE, ash: style === 'explosive' ? STILL_PLUME_SPRITES : 0 };
  return PARTICLE_CAPS[tier][style];
}

/** The still ash plume shown under reduced motion for an explosive eruption. */
export const STILL_PLUME_SPRITES = 36;

/** Seconds between explosive bursts. Far slower than three a second (WCAG 2.3.1). */
export const BURST_INTERVAL_S = 2.8;
/** The burst glow rises over this long and fades over GLOW_FADE_S: a swell, never a flash. */
export const GLOW_RISE_S = 0.35;
export const GLOW_FADE_S = 1.6;

const GRAVITY = 9.8 * 1.4;

/** How bright an explosive burst's glow is, `t` seconds after it started: 0 to 1, smooth. */
export function burstGlow(t: number): number {
  if (t < 0) return 0;
  if (t < GLOW_RISE_S) {
    const u = t / GLOW_RISE_S;
    return u * u * (3 - 2 * u);
  }
  const u = Math.min(1, (t - GLOW_RISE_S) / GLOW_FADE_S);
  return 1 - u * u * (3 - 2 * u);
}

/** One pool of particles, stored in flat arrays so nothing is allocated per frame. */
export class ParticlePool {
  readonly capacity: number;
  count = 0;
  readonly position: Float32Array;
  readonly velocity: Float32Array;
  readonly age: Float32Array;
  readonly life: Float32Array;
  readonly size: Float32Array;

  constructor(capacity: number) {
    this.capacity = capacity;
    this.position = new Float32Array(capacity * 3);
    this.velocity = new Float32Array(capacity * 3);
    this.age = new Float32Array(capacity);
    this.life = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
  }

  /** Adds a particle, or does nothing when the pool is full (the cap). */
  spawn(p: [number, number, number], v: [number, number, number], life: number, size: number) {
    if (this.count >= this.capacity) return false;
    const i = this.count++;
    this.position.set(p, i * 3);
    this.velocity.set(v, i * 3);
    this.age[i] = 0;
    this.life[i] = life;
    this.size[i] = size;
    return true;
  }

  /** Removes particle i by moving the last one into its place. */
  kill(i: number) {
    const last = --this.count;
    if (i === last) return;
    this.position.copyWithin(i * 3, last * 3, last * 3 + 3);
    this.velocity.copyWithin(i * 3, last * 3, last * 3 + 3);
    this.age[i] = this.age[last]!;
    this.life[i] = this.life[last]!;
    this.size[i] = this.size[last]!;
  }
}

export interface EruptionOptions {
  style: EruptionStyle;
  tier: QualityTier;
  reducedMotion: boolean;
  seed: number;
}

/**
 * The particle simulation for one eruption style. Call `step` each frame while erupting; it never
 * holds more particles than the caps allow.
 */
export class EruptionSim {
  readonly caps: ParticleCaps;
  readonly blobs: ParticlePool;
  readonly bombs: ParticlePool;
  readonly ash: ParticlePool;
  /** Seconds since the eruption started. */
  time = 0;
  /** How many explosive bursts have gone off (for the boom sound). */
  bursts = 0;
  private lastBurst = -Infinity;
  private emitCarry = 0;
  private ashCarry = 0;
  private readonly random: () => number;

  constructor(
    private readonly field: VolcanoField,
    private readonly options: EruptionOptions,
  ) {
    this.caps = particleCaps(options.tier, options.style, options.reducedMotion);
    this.blobs = new ParticlePool(this.caps.blobs);
    this.bombs = new ParticlePool(this.caps.bombs);
    this.ash = new ParticlePool(this.caps.ash);
    this.random = seededRandom(options.seed);
    if (options.reducedMotion) this.buildStillPlume();
  }

  private get peak() {
    return this.field.height;
  }

  /** Seconds since the last burst, for its glow. Infinity before the first. */
  get sinceBurst() {
    return this.time - this.lastBurst;
  }

  /** The current burst glow, 0 to 1. */
  get glow() {
    return this.options.style === 'explosive' && !this.options.reducedMotion
      ? burstGlow(this.sinceBurst)
      : 0;
  }

  /** Advances the eruption by `dt` seconds (capped, so a slow frame never jumps). */
  step(dt: number) {
    if (this.options.reducedMotion) return;
    const delta = Math.min(dt, 1 / 20);
    this.time += delta;
    const { style } = this.options;
    if (style === 'ooze') this.emitBubbles(delta);
    if (style === 'fountain') this.emitFountain(delta);
    if (style === 'explosive') {
      if (this.time - this.lastBurst >= BURST_INTERVAL_S) this.burst();
      this.emitAsh(delta, 26);
    }
    if (style === 'fountain') this.emitAsh(delta, 4);
    this.moveBallistic(this.blobs, delta, true);
    this.moveBallistic(this.bombs, delta, true);
    this.moveAsh(delta);
  }

  private vent(index = Math.floor(this.random() * this.field.vents.length)) {
    return this.field.vents[index] ?? this.field.vents[0]!;
  }

  private emitBubbles(delta: number) {
    this.emitCarry += delta * 6 * this.field.vents.length;
    while (this.emitCarry >= 1) {
      this.emitCarry -= 1;
      const vent = this.vent();
      const angle = this.random() * Math.PI * 2;
      const r = this.random() * vent.radius * 0.5;
      this.blobs.spawn(
        [vent.x + Math.cos(angle) * r, vent.y + 0.1, vent.z + Math.sin(angle) * r],
        [0, 0.6 + this.random() * 0.6, 0],
        0.8 + this.random() * 0.6,
        0.25 + this.random() * 0.2,
      );
    }
  }

  private emitFountain(delta: number) {
    const rate = this.caps.blobs * 0.55;
    this.emitCarry += delta * rate;
    const speed = Math.sqrt(2 * GRAVITY * this.peak * 0.32);
    while (this.emitCarry >= 1) {
      this.emitCarry -= 1;
      const vent = this.vent();
      const angle = this.random() * Math.PI * 2;
      const spread = 0.12 + this.random() * 0.12;
      const up = speed * (0.7 + this.random() * 0.4);
      this.blobs.spawn(
        [vent.x, vent.y + 0.3, vent.z],
        [Math.cos(angle) * up * spread, up, Math.sin(angle) * up * spread],
        3,
        0.22 + this.random() * 0.25,
      );
    }
  }

  private burst() {
    this.lastBurst = this.time;
    this.bursts += 1;
    const speed = Math.sqrt(2 * GRAVITY * this.peak * 0.38);
    const vent = this.vent(0);
    const count = Math.min(this.caps.bombs, Math.max(8, Math.round(this.caps.bombs * 0.45)));
    for (let i = 0; i < count; i++) {
      const angle = this.random() * Math.PI * 2;
      const tilt = 0.25 + this.random() * 0.55;
      const up = speed * (0.6 + this.random() * 0.5);
      this.bombs.spawn(
        [vent.x, vent.y + 0.5, vent.z],
        [Math.cos(angle) * up * tilt, up, Math.sin(angle) * up * tilt],
        8,
        0.35 + this.random() * 0.45,
      );
    }
  }

  private emitAsh(delta: number, rate: number) {
    this.ashCarry += delta * rate;
    const vent = this.vent(0);
    while (this.ashCarry >= 1) {
      this.ashCarry -= 1;
      this.ash.spawn(
        [
          vent.x + (this.random() - 0.5) * vent.radius,
          vent.y + 1,
          vent.z + (this.random() - 0.5) * vent.radius,
        ],
        [(this.random() - 0.5) * 1.2, 3.5 + this.random() * 3, (this.random() - 0.5) * 1.2],
        9 + this.random() * 5,
        2 + this.random() * 2,
      );
    }
  }

  /** Moves blobs or bombs under gravity; when one lands it splashes into a few small blobs. */
  private moveBallistic(pool: ParticlePool, delta: number, splash: boolean) {
    for (let i = pool.count - 1; i >= 0; i--) {
      pool.age[i]! += delta;
      const p = i * 3;
      pool.velocity[p + 1]! -= GRAVITY * delta;
      pool.position[p]! += pool.velocity[p]! * delta;
      pool.position[p + 1]! += pool.velocity[p + 1]! * delta;
      pool.position[p + 2]! += pool.velocity[p + 2]! * delta;
      const x = pool.position[p]!;
      const y = pool.position[p + 1]!;
      const z = pool.position[p + 2]!;
      const ground = this.field.heightAt(x, z);
      const landed = y <= ground && pool.velocity[p + 1]! < 0;
      if (landed && splash && pool.size[i]! > 0.2) this.splash(x, ground, z, pool.size[i]!);
      if (landed || pool.age[i]! >= pool.life[i]!) pool.kill(i);
    }
  }

  private splash(x: number, y: number, z: number, size: number) {
    const pieces = size > 0.5 ? 4 : 2;
    for (let k = 0; k < pieces; k++) {
      const angle = this.random() * Math.PI * 2;
      const speed = 1.5 + this.random() * 2;
      this.blobs.spawn(
        [x, y + 0.05, z],
        [Math.cos(angle) * speed, 2 + this.random() * 2, Math.sin(angle) * speed],
        0.8,
        size * 0.4,
      );
    }
  }

  /** Ash rises, spreads and drifts on the wind, then fades. */
  private moveAsh(delta: number) {
    const pool = this.ash;
    for (let i = pool.count - 1; i >= 0; i--) {
      pool.age[i]! += delta;
      if (pool.age[i]! >= pool.life[i]!) {
        pool.kill(i);
        continue;
      }
      const p = i * 3;
      pool.velocity[p]! += 0.5 * delta; // A gentle wind.
      pool.velocity[p + 1]! *= 1 - 0.12 * delta;
      pool.position[p]! += pool.velocity[p]! * delta;
      pool.position[p + 1]! += pool.velocity[p + 1]! * delta;
      pool.position[p + 2]! += pool.velocity[p + 2]! * delta;
      pool.size[i]! += delta * 0.9;
    }
  }

  /** Reduced motion: a still column of ash that never moves (V-M7). */
  private buildStillPlume() {
    const vent = this.vent(0);
    for (let i = 0; i < this.caps.ash; i++) {
      const rise = (i / this.caps.ash) * this.peak * 0.9;
      const spread = 1 + rise * 0.25;
      this.ash.spawn(
        [
          vent.x + (this.random() - 0.5) * spread + rise * 0.12,
          vent.y + 1 + rise,
          vent.z + (this.random() - 0.5) * spread,
        ],
        [0, 0, 0],
        Infinity,
        2 + rise * 0.18,
      );
    }
  }
}
