/**
 * Volcano Maker's content and options (V-M1, V-M4, V-M5): the six Volcano types, starting a new
 * Volcano from a type, Surprise me, and the live text description (V-M7).
 */
import typesJson from '../../data/volcano-types.json';
import type { VolcanoType } from '../../data/schema';
import {
  ERUPTION_STYLES,
  GENERATOR_VERSION,
  LAVA_COLOURS,
  ROCKS,
  SEED_MAX,
  SLIDER_RANGES,
  VENT_RANGE,
  VOLCANO_SETTINGS,
  VOLCANO_TYPE_IDS,
  clampParams,
  type EruptionStyle,
  type LavaColour,
  type Rock,
  type VolcanoParams,
  type VolcanoSetting,
  type VolcanoTypeId,
} from '../../data/volcano-params';

/** Validated in CI by npm run validate:content, so trusted here. */
export const VOLCANO_TYPES = typesJson as VolcanoType[];

export const getVolcanoType = (id: VolcanoTypeId): VolcanoType =>
  VOLCANO_TYPES.find((type) => type.id === id) ?? VOLCANO_TYPES[0]!;

export const ROCK_NAMES: Record<Rock, string> = {
  basalt: 'Basalt black',
  ash: 'Ash grey',
  red: 'Red-brown',
};

export const LAVA_COLOUR_NAMES: Record<LavaColour, string> = {
  orange: 'Orange',
  red: 'Red',
  yellow: 'Yellow',
  blue: 'Blue',
  green: 'Green',
  purple: 'Purple',
};

/** The hot and warm colours of each lava colour, for the swatches and the lava shader. */
export const LAVA_PALETTE: Record<LavaColour, { hot: string; warm: string }> = {
  orange: { hot: '#ffd45a', warm: '#ff6a10' },
  red: { hot: '#ffb347', warm: '#e0250c' },
  yellow: { hot: '#fff6a8', warm: '#ffb21a' },
  blue: { hot: '#bff4ff', warm: '#2a7dff' },
  green: { hot: '#e4ffa8', warm: '#2fcf3a' },
  purple: { hot: '#ffc2ff', warm: '#9a32e8' },
};

export const ERUPTION_NAMES: Record<EruptionStyle, string> = {
  ooze: 'Gentle oozing',
  fountain: 'Lava fountain',
  explosive: 'Explosive',
};

export const SETTING_NAMES: Record<VolcanoSetting, string> = {
  island: 'Island in the sea',
  jungle: 'Prehistoric jungle',
  desert: 'Desert',
  icy: 'Icy land',
};

/** A fresh noise seed. */
export const newSeed = (random: () => number = Math.random) =>
  Math.floor(random() * (SEED_MAX + 1));

/** A new Volcano of a type, with that type's starting options. */
export function volcanoFromType(
  type: VolcanoTypeId,
  seed: number,
  keep: Partial<Pick<VolcanoParams, 'setting' | 'night' | 'snowCap' | 'scaleDinosaur'>> = {},
): VolcanoParams {
  return clampParams(
    {
      ...getVolcanoType(type).defaults,
      type,
      snowCap: type === 'stratovolcano',
      setting: 'island',
      night: false,
      scaleDinosaur: false,
      ...keep,
      seed,
      generatorVersion: GENERATOR_VERSION,
    },
    getVolcanoType(type).defaults,
  );
}

/** The Volcano a new visit starts with: a stratovolcano on an island, by day. */
export const startingVolcano = (seed = newSeed()) => volcanoFromType('stratovolcano', seed);

const pick = <T>(list: readonly T[], random: () => number): T =>
  list[Math.floor(random() * list.length)]!;

const between = (min: number, max: number, random: () => number) =>
  min + Math.floor(random() * (max - min + 1));

/**
 * Surprise me (V-M5): a random, valid Volcano with a new seed. Fun lava colours turn up now and
 * then, but real colours are much more likely.
 */
export function surpriseVolcano(random: () => number = Math.random): VolcanoParams {
  const type = pick(VOLCANO_TYPE_IDS, random);
  const defaults = getVolcanoType(type).defaults;
  const nudge = (value: number, id: keyof typeof SLIDER_RANGES) =>
    Math.min(
      SLIDER_RANGES[id].max,
      Math.max(SLIDER_RANGES[id].min, value + between(-20, 20, random)),
    );
  const lavaColour: LavaColour =
    random() < 0.8 ? pick(LAVA_COLOURS.slice(0, 3), random) : pick(LAVA_COLOURS, random);
  return clampParams({
    type,
    height: nudge(defaults.height, 'height'),
    slope: nudge(defaults.slope, 'slope'),
    craterSize: type === 'lava-dome' ? 0 : nudge(defaults.craterSize, 'craterSize'),
    vents: between(VENT_RANGE.min, type === 'fissure' ? VENT_RANGE.max : 3, random),
    rock: pick(ROCKS, random),
    snowCap: random() < 0.35,
    lavaColour,
    runny: nudge(defaults.runny, 'runny'),
    amount: nudge(defaults.amount, 'amount'),
    eruption: pick(ERUPTION_STYLES, random),
    setting: pick(VOLCANO_SETTINGS, random),
    night: random() < 0.4,
    scaleDinosaur: false,
    seed: newSeed(random),
    generatorVersion: GENERATOR_VERSION,
  });
}

const NUMBER_WORDS = ['no', 'one', 'two', 'three', 'four', 'five'];

const heightWord = (height: number) =>
  height >= 85 ? 'very tall' : height >= 60 ? 'tall' : height >= 30 ? 'medium-sized' : 'low';

const steepWord = (slope: number) => (slope >= 75 ? 'steep' : slope <= 25 ? 'gently sloping' : '');

const ROCK_WORDS: Record<Rock, string> = {
  basalt: 'black basalt',
  ash: 'grey ash',
  red: 'red-brown rock',
};

const SETTING_WORDS: Record<VolcanoSetting, string> = {
  island: 'on an island in the sea',
  jungle: 'in a prehistoric jungle',
  desert: 'in a desert',
  icy: 'in an icy land',
};

const runnyWord = (runny: number) => (runny >= 70 ? 'runny ' : runny <= 25 ? 'thick, sticky ' : '');

const article = (phrase: string) => (/^[aeiou]/i.test(phrase) ? 'An' : 'A');

/**
 * The live description (V-M7), for example "A tall stratovolcano with a snow cap, on an island
 * in the sea, gently oozing orange lava."
 */
export function describeVolcano(params: VolcanoParams, options: { paused?: boolean } = {}) {
  const type = getVolcanoType(params.type);
  const shape = [heightWord(params.height), steepWord(params.slope)].filter(Boolean).join(', ');
  const lead = `${shape} ${type.shortName.toLowerCase()}`;
  const extras = [
    `made of ${ROCK_WORDS[params.rock]}`,
    params.snowCap ? 'with a snow cap' : '',
    params.vents > 1 ? `with ${NUMBER_WORDS[params.vents]} vents` : '',
  ].filter(Boolean);
  const lava = `${runnyWord(params.runny)}${LAVA_COLOUR_NAMES[params.lavaColour].toLowerCase()} lava`;
  const eruption = {
    ooze: `gently oozing ${lava}`,
    fountain: `shooting a fountain of ${lava}`,
    explosive: `erupting explosively, with an ash cloud, lava bombs and ${lava}`,
  }[params.eruption];
  const where = `${SETTING_WORDS[params.setting]}${params.night ? ', at night' : ''}`;
  const dinosaur = params.scaleDinosaur ? ' A tiny dinosaur stands nearby to show its size.' : '';
  const paused = options.paused ? ' Everything is paused.' : '';
  return `${article(lead)} ${lead} ${extras.join(' ')}, ${where}, ${eruption}.${dinosaur}${paused}`;
}

/**
 * Options from the address, for example `/volcano?type=caldera&eruption=explosive&setting=island
 * &time=night`, used by `npm run measure:fps` and links. Anything unknown is ignored.
 */
export function volcanoFromSearch(search: URLSearchParams, seed: number): VolcanoParams | null {
  const type = search.get('type');
  const keys = ['type', 'eruption', 'setting', 'time', 'lava', 'rock'];
  if (!keys.some((key) => search.has(key))) return null;
  const base = volcanoFromType(
    (VOLCANO_TYPE_IDS as readonly string[]).includes(type ?? '')
      ? (type as VolcanoTypeId)
      : 'stratovolcano',
    seed,
  );
  return clampParams(
    {
      ...base,
      eruption: search.get('eruption') ?? base.eruption,
      setting: search.get('setting') ?? base.setting,
      night: search.get('time') === 'night' ? true : base.night,
      lavaColour: search.get('lava') ?? base.lavaColour,
      rock: search.get('rock') ?? base.rock,
    },
    getVolcanoType(base.type).defaults,
  );
}

export { GENERATOR_VERSION };
