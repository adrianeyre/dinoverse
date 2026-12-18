/**
 * The options a Volcano is made from (PRD §8.8.1 V-M4, ADR 0008): the ids, the slider ranges and
 * the shape of a Volcano's parameters. Shared by the content schema, the CI scripts, saved state
 * and the Volcano Maker itself, so it must stay free of browser- or Vite-only code.
 */

export const VOLCANO_TYPE_IDS = [
  'shield',
  'stratovolcano',
  'cinder-cone',
  'caldera',
  'lava-dome',
  'fissure',
] as const;
export type VolcanoTypeId = (typeof VOLCANO_TYPE_IDS)[number];

export const ROCKS = ['basalt', 'ash', 'red'] as const;
export type Rock = (typeof ROCKS)[number];

/** Real lava glows yellow, orange or red. The rest are for fun, with an Honesty label. */
export const REAL_LAVA_COLOURS = ['orange', 'red', 'yellow'] as const;
export const FUN_LAVA_COLOURS = ['blue', 'green', 'purple'] as const;
export const LAVA_COLOURS = [...REAL_LAVA_COLOURS, ...FUN_LAVA_COLOURS] as const;
export type LavaColour = (typeof LAVA_COLOURS)[number];

export const ERUPTION_STYLES = ['ooze', 'fountain', 'explosive'] as const;
export type EruptionStyle = (typeof ERUPTION_STYLES)[number];

export const VOLCANO_SETTINGS = ['island', 'jungle', 'desert', 'icy'] as const;
export type VolcanoSetting = (typeof VOLCANO_SETTINGS)[number];

/** The chunky sliders. Every one is a whole number in its range. */
export const SLIDER_RANGES = {
  height: { min: 0, max: 100 },
  slope: { min: 0, max: 100 },
  craterSize: { min: 0, max: 100 },
  runny: { min: 0, max: 100 },
  amount: { min: 0, max: 100 },
} as const;
export type SliderId = keyof typeof SLIDER_RANGES;

export const VENT_RANGE = { min: 1, max: 5 } as const;

/** Noise seeds are whole numbers from 0 to SEED_MAX. */
export const SEED_MAX = 2 ** 31 - 1;

/**
 * The version of the generator that shapes a Volcano from its parameters. Bump it (and add a
 * saved-state migration) only for a change that would alter the shape of saved Volcanoes
 * (ADR 0008).
 */
export const GENERATOR_VERSION = 1;

/** The shape options a Volcano type sets as its starting point. */
export interface VolcanoShape {
  height: number;
  slope: number;
  craterSize: number;
  vents: number;
}

/** Everything a Volcano type starts with (volcano-types.json `defaults`). */
export interface VolcanoDefaults extends VolcanoShape {
  rock: Rock;
  lavaColour: LavaColour;
  runny: number;
  amount: number;
  eruption: EruptionStyle;
}

/** A whole Volcano: what is saved, and all the generator and scene need to rebuild it exactly. */
export interface VolcanoParams extends VolcanoDefaults {
  type: VolcanoTypeId;
  snowCap: boolean;
  setting: VolcanoSetting;
  night: boolean;
  /** A tiny dinosaur silhouette beside the Volcano, for scale. Off by default. */
  scaleDinosaur: boolean;
  seed: number;
  generatorVersion: number;
}

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  typeof value === 'string' && (list as readonly string[]).includes(value);

export const isVolcanoTypeId = (value: unknown): value is VolcanoTypeId =>
  isOneOf(VOLCANO_TYPE_IDS, value);

/** A number forced into a whole number between min and max; `fallback` if it is not a number. */
export function clampWhole(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

/** The plain, middle-of-the-road starting point, used when nothing better is known. */
export const BASE_DEFAULTS: VolcanoDefaults = {
  height: 60,
  slope: 55,
  craterSize: 30,
  vents: 1,
  rock: 'basalt',
  lavaColour: 'orange',
  runny: 50,
  amount: 50,
  eruption: 'ooze',
};

/**
 * Turns anything into valid Volcano parameters: numbers are rounded and clamped to their ranges
 * and unknown options fall back to `defaults`. Saved state and the generator both use this, so a
 * damaged or hand-edited Volcano can never break the page.
 */
export function clampParams(
  input: unknown,
  defaults: VolcanoDefaults = BASE_DEFAULTS,
): VolcanoParams {
  const raw = (typeof input === 'object' && input !== null ? input : {}) as Record<string, unknown>;
  const slider = (id: SliderId) =>
    clampWhole(raw[id], SLIDER_RANGES[id].min, SLIDER_RANGES[id].max, defaults[id]);
  return {
    type: isVolcanoTypeId(raw.type) ? raw.type : 'stratovolcano',
    height: slider('height'),
    slope: slider('slope'),
    craterSize: slider('craterSize'),
    vents: clampWhole(raw.vents, VENT_RANGE.min, VENT_RANGE.max, defaults.vents),
    rock: isOneOf(ROCKS, raw.rock) ? raw.rock : defaults.rock,
    snowCap: typeof raw.snowCap === 'boolean' ? raw.snowCap : false,
    lavaColour: isOneOf(LAVA_COLOURS, raw.lavaColour) ? raw.lavaColour : defaults.lavaColour,
    runny: slider('runny'),
    amount: slider('amount'),
    eruption: isOneOf(ERUPTION_STYLES, raw.eruption) ? raw.eruption : defaults.eruption,
    setting: isOneOf(VOLCANO_SETTINGS, raw.setting) ? raw.setting : 'island',
    night: typeof raw.night === 'boolean' ? raw.night : false,
    scaleDinosaur: typeof raw.scaleDinosaur === 'boolean' ? raw.scaleDinosaur : false,
    seed: clampWhole(raw.seed, 0, SEED_MAX, 1),
    generatorVersion: clampWhole(raw.generatorVersion, 1, GENERATOR_VERSION, GENERATOR_VERSION),
  };
}

export const isFunLavaColour = (colour: LavaColour) =>
  (FUN_LAVA_COLOURS as readonly string[]).includes(colour);
