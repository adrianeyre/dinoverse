/**
 * The one versioned saved-state object (ADR 0001, PRD R5). All child state lives here.
 * Bump SAVED_STATE_VERSION and add a step to `migrations` whenever the shape changes.
 */
import { DEFAULT_VOICE, isVoiceId, type VoiceId } from '../voices';
import { clampParams, isVolcanoTypeId, type VolcanoParams } from '../../data/volcano-params';

export type Level = 'easy' | 'expert';

export interface Settings {
  /** Child's name, entered at runtime behind the Parent gate. Never committed. Empty = no name. */
  name: string;
  level: Level;
  /** Sound effects: taps, chimes and reward sounds (A3). Read-aloud is controlled by `muted`. */
  sound: boolean;
  /** Global mute (A4): silences every sound, including read-aloud, roars and ambient sound. */
  muted: boolean;
  /** Global volume from 0 to 1 (A4), applied to every sound including read-aloud. */
  volume: number;
  /** Soft ambient soundscapes on the world map (A2). Off by default. */
  ambient: boolean;
  /** The read-aloud voice (ADR 0007): British, American or Irish English, male or female. */
  voice: VoiceId;
  speechRate: number;
  autoRotate: boolean;
  /** High-contrast colours (P2). null follows the device's `prefers-contrast: more`. */
  highContrast: boolean | null;
  /** Less movement (P2). null follows the device's `prefers-reduced-motion: reduce`. */
  reducedMotion: boolean | null;
  /** The optional dyslexia-friendly font (§11.2). */
  dyslexiaFont: boolean;
  /** True once the AR safe-play and hint cards have been shown (AR10, AR15). */
  arIntroSeen: boolean;
  /** "A Child" height in centimetres for Size view (S3). Set behind the Parent gate, never committed. */
  childHeightCm: number;
  /** Adaptive mode: after a strong or weak quiz the mascot suggests a Level change (Q3). */
  adaptive: boolean;
  /** Hotspot labels ("Horns", "Beak", "Legs") on the 3D model (V5). On by default. */
  showLabels: boolean;
  /** The Creature's habitat as a photographic backdrop and ground in the 3D viewer. Off by default. */
  habitat: boolean;
}

/** A quiz's personal best (Q7). Quiz ids are `mini:<creature-id>` or `big`. */
export interface QuizBest {
  score: number;
  total: number;
  stars: number;
}

/** Something earned once, with the day it was earned (Q8). */
export interface Earned {
  id: string;
  /** ISO date, for example 2026-12-14. */
  earned: string;
}

export interface Progress {
  creaturesMet: string[];
  /** Creature ids the child has hearted (F6). */
  favourites: string[];
  /** Finished quizzes of any kind, for quiz Badges. */
  quizzesCompleted: number;
  quizBests: Record<string, QuizBest>;
  /** One Sticker per Creature (R1), keyed by Creature id. */
  stickers: Earned[];
  badges: Earned[];
  /** Finished games of any kind (every finished game is a win), for game Badges (R1b). */
  gamesWon: number;
  /** Finished games per game id, for example `{ "fossil-dig": 2 }`. */
  gameWins: Record<string, number>;
  /** Daily visits for Dino of the Day (R4). A missed day never resets `best` or `daysVisited`. */
  streak: Streak;
  /** Creatures placed in My Dino Park (G9). */
  park: ParkPlacement[];
  /** Design Your Own Dinosaur creations (C1, C3). */
  creations: Creation[];
  /** Paint-by-part versions of Creatures (C2). */
  paintings: Painting[];
  /** Volcanoes made in Volcano Maker (V-M6): each is only its parameters and a seed. */
  volcanoes: SavedVolcano[];
}

/** Consecutive-day visits (R4). Dates are local ISO dates, for example 2026-12-14. */
export interface Streak {
  /** Days in the current run of consecutive visits. 0 before the first visit. */
  current: number;
  /** The longest run ever, kept when a day is missed. */
  best: number;
  /** All the different days Dinoverse has been visited. */
  daysVisited: number;
  /** The last day visited, or null before the first visit. */
  lastVisit: string | null;
}

/** One Creature placed in My Dino Park (G9). `x` and `y` are fractions (0–1) of the scene. */
export interface ParkPlacement {
  /** Unique per placement, so the same Creature can be placed more than once. */
  key: string;
  creatureId: string;
  x: number;
  y: number;
}

/** A Design Your Own Dinosaur creation (C1). Part, colour and pattern ids come from the parts library. */
export interface Creation {
  id: string;
  name: string;
  head: string;
  body: string;
  tail: string;
  /** Main colour as #rrggbb. */
  colour: string;
  pattern: string;
  /** Pattern colour as #rrggbb. */
  patternColour: string;
  /** ISO dates. */
  created: string;
  updated: string;
}

/** A paint-by-part version of a Creature's Life model (C2), keyed by paintable part id. */
export interface Painting {
  id: string;
  creatureId: string;
  /** Part id → colour as #rrggbb. */
  colours: Record<string, string>;
  /** ISO date. */
  created: string;
}

/**
 * A Volcano saved from Volcano Maker (V-M6, ADR 0008). Only its parameters, seed and generator
 * version are kept, never a mesh: the generator rebuilds the same mountain from them.
 */
export interface SavedVolcano {
  id: string;
  name: string;
  params: VolcanoParams;
  /** ISO dates. */
  created: string;
  updated: string;
}

export interface SavedState {
  settings: Settings;
  progress: Progress;
}

export const STORAGE_KEY = 'dinoverse';
export const SAVED_STATE_VERSION = 10;

/** A typical seven-year-old's height, used for "A Child" until a grown-up sets one (S3). */
export const DEFAULT_CHILD_HEIGHT_CM = 120;
export const CHILD_HEIGHT_RANGE_CM = { min: 50, max: 180 } as const;
/** The old "Dad" and "An Adult" default (versions 4 to 8), kept for the migrations. */
const LEGACY_ADULT_HEIGHT_CM = 180;
/** Starting volume (A4): loud enough to hear, gentle enough for small ears. */
export const DEFAULT_VOLUME = 0.8;

export const defaultSettings: Settings = {
  name: '',
  level: 'expert',
  sound: true,
  muted: false,
  volume: DEFAULT_VOLUME,
  ambient: false,
  voice: DEFAULT_VOICE,
  speechRate: 1,
  autoRotate: true,
  highContrast: null,
  reducedMotion: null,
  dyslexiaFont: false,
  arIntroSeen: false,
  childHeightCm: DEFAULT_CHILD_HEIGHT_CM,
  adaptive: false,
  showLabels: true,
  habitat: false,
};

export const defaultSavedState = (): SavedState => ({
  settings: { ...defaultSettings },
  progress: {
    creaturesMet: [],
    favourites: [],
    quizzesCompleted: 0,
    quizBests: {},
    stickers: [],
    badges: [],
    gamesWon: 0,
    gameWins: {},
    streak: { ...defaultStreak },
    park: [],
    creations: [],
    paintings: [],
    volcanoes: [],
  },
});

export const defaultStreak: Streak = { current: 0, best: 0, daysVisited: 0, lastVisit: null };

/** Limits that keep a damaged or hostile import from bloating saved state. */
export const SAVED_STATE_LIMITS = {
  parkPlacements: 8,
  creations: 50,
  paintings: 50,
  /** About 20 Volcanoes (V-M6). */
  volcanoes: 20,
  nameLength: 40,
} as const;

/** Version 1 was the flat prototype shape. */
export interface SavedStateV1 {
  name?: string;
  level?: Level;
  soundOn?: boolean;
  creaturesMet?: string[];
}

type Migration = (state: unknown) => unknown;

/** migrations[n] upgrades a version-n object to version n + 1. */
export const migrations: Record<number, Migration> = {
  1: (state) => {
    const v1 = (state ?? {}) as SavedStateV1;
    return {
      settings: {
        ...defaultSettings,
        name: v1.name ?? defaultSettings.name,
        level: v1.level ?? defaultSettings.level,
        sound: v1.soundOn ?? defaultSettings.sound,
      },
      progress: { creaturesMet: v1.creaturesMet ?? [] },
    };
  },
  /** Version 3 adds Favourites. */
  2: (state) => {
    const v2 = (state ?? {}) as { progress?: Record<string, unknown> };
    return { ...v2, progress: { ...v2.progress, favourites: [] } };
  },
  /** Version 4 adds the "Dad" height (later "An Adult", then "A Child" in version 9), adaptive mode, quiz scores, Stickers and Badges. */
  3: (state) => {
    const v3 = (state ?? {}) as {
      settings?: Record<string, unknown>;
      progress?: Record<string, unknown>;
    };
    return {
      ...v3,
      settings: { ...v3.settings, dadHeightCm: LEGACY_ADULT_HEIGHT_CM, adaptive: false },
      progress: {
        ...v3.progress,
        quizzesCompleted: 0,
        quizBests: {},
        stickers: [],
        badges: [],
      },
    };
  },
  /** Version 5 adds game wins (Phase 4). */
  4: (state) => {
    const v4 = (state ?? {}) as { progress?: Record<string, unknown> };
    return { ...v4, progress: { ...v4.progress, gamesWon: 0, gameWins: {} } };
  },
  /** Version 6 adds the daily streak, My Dino Park, creations and paintings (Phases 5 and 6). */
  5: (state) => {
    const v5 = (state ?? {}) as { progress?: Record<string, unknown> };
    return {
      ...v5,
      progress: {
        ...v5.progress,
        streak: { ...defaultStreak },
        park: [],
        creations: [],
        paintings: [],
      },
    };
  },
  /**
   * Version 7 adds mute, volume, ambient sound, the dyslexia-friendly font and the AR intro flag
   * (Phases 7 and 7b). High contrast and Less movement that were never switched on now follow the
   * device (null); ones the grown-up switched on stay on.
   */
  6: (state) => {
    const v6 = (state ?? {}) as { settings?: Record<string, unknown> };
    const settings = v6.settings ?? {};
    return {
      ...v6,
      settings: {
        ...settings,
        muted: false,
        volume: DEFAULT_VOLUME,
        ambient: false,
        dyslexiaFont: false,
        arIntroSeen: false,
        highContrast: settings.highContrast === true ? true : null,
        reducedMotion: settings.reducedMotion === true ? true : null,
      },
    };
  },
  /**
   * Version 8 renames the "Dad" height to "An Adult" height, swaps the device voice for one of
   * the six read-aloud voices (British male to start with, ADR 0007), and adds the 3D viewer's
   * label and habitat switches.
   */
  7: (state) => {
    const v7 = (state ?? {}) as { settings?: Record<string, unknown> };
    const settings = { ...v7.settings };
    const { dadHeightCm } = settings;
    delete settings.dadHeightCm;
    delete settings.voiceURI;
    return {
      ...v7,
      settings: {
        ...settings,
        adultHeightCm: dadHeightCm ?? LEGACY_ADULT_HEIGHT_CM,
        voice: DEFAULT_VOICE,
        showLabels: true,
        habitat: false,
      },
    };
  },
  /**
   * Version 9 swaps Size view's "An Adult" for "A Child". An adult's height means nothing for a
   * child, so the child starts at the usual height.
   */
  8: (state) => {
    const v8 = (state ?? {}) as { settings?: Record<string, unknown> };
    const settings = { ...v8.settings };
    delete settings.adultHeightCm;
    return { ...v8, settings: { ...settings, childHeightCm: DEFAULT_CHILD_HEIGHT_CM } };
  },
  /** Version 10 adds Volcanoes from Volcano Maker (Phase 6b, V-M6). */
  9: (state) => {
    const v9 = (state ?? {}) as { progress?: Record<string, unknown> };
    return { ...v9, progress: { ...v9.progress, volcanoes: [] } };
  },
};

export function migrate(state: unknown, fromVersion: number): unknown {
  let current = state;
  for (let version = fromVersion; version < SAVED_STATE_VERSION; version++) {
    const step = migrations[version];
    if (!step) throw new Error(`No migration from saved-state version ${version}`);
    current = step(current);
  }
  return current;
}

const stringList = (value: unknown): string[] =>
  Array.isArray(value)
    ? [...new Set(value.filter((id): id is string => typeof id === 'string'))]
    : [];

const isoDate = (value: unknown): value is string =>
  typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

/** A list of earned things, one per id, each with a valid date. */
const earnedList = (value: unknown): Earned[] => {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== 'string' || !isoDate(item.earned)) return [];
    if (seen.has(item.id)) return [];
    seen.add(item.id);
    return [{ id: item.id, earned: item.earned }];
  });
};

const wholeNumber = (value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0;

const quizBests = (value: unknown): Record<string, QuizBest> => {
  if (!isRecord(value)) return {};
  const out: Record<string, QuizBest> = {};
  for (const [id, best] of Object.entries(value)) {
    if (!isRecord(best)) continue;
    const { score, total, stars } = best;
    if (!wholeNumber(score) || !wholeNumber(total) || !wholeNumber(stars)) continue;
    if ((score as number) > (total as number) || (total as number) === 0) continue;
    if ((stars as number) < 1 || (stars as number) > 3) continue;
    out[id] = { score: score as number, total: total as number, stars: stars as number };
  }
  return out;
};

const gameWins = (value: unknown): Record<string, number> => {
  if (!isRecord(value)) return {};
  const out: Record<string, number> = {};
  for (const [id, wins] of Object.entries(value)) {
    if (wholeNumber(wins) && (wins as number) > 0) out[id] = wins as number;
  }
  return out;
};

const isColour = (value: unknown): value is string =>
  typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);

const shortText = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= SAVED_STATE_LIMITS.nameLength;

const fraction = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1;

const streak = (value: unknown): Streak => {
  if (!isRecord(value)) return { ...defaultStreak };
  const { current, best, daysVisited, lastVisit } = value;
  if (!wholeNumber(current) || !wholeNumber(best) || !wholeNumber(daysVisited)) {
    return { ...defaultStreak };
  }
  if (lastVisit !== null && !isoDate(lastVisit)) return { ...defaultStreak };
  return {
    current: current as number,
    best: Math.max(best as number, current as number),
    daysVisited: Math.max(daysVisited as number, current as number),
    lastVisit: lastVisit as string | null,
  };
};

/** Keeps items with a valid, unique id, up to a limit. */
function uniqueList<T extends { [K in Key]: string }, Key extends string>(
  value: unknown,
  key: Key,
  limit: number,
  parse: (item: Record<string, unknown>) => T | undefined,
): T[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of value) {
    if (out.length >= limit) break;
    if (!isRecord(item)) continue;
    const parsed = parse(item);
    if (!parsed || seen.has(parsed[key])) continue;
    seen.add(parsed[key]);
    out.push(parsed);
  }
  return out;
}

const park = (value: unknown): ParkPlacement[] =>
  uniqueList(value, 'key', SAVED_STATE_LIMITS.parkPlacements, (item) =>
    shortText(item.key) && shortText(item.creatureId) && fraction(item.x) && fraction(item.y)
      ? { key: item.key, creatureId: item.creatureId, x: item.x, y: item.y }
      : undefined,
  );

const creations = (value: unknown): Creation[] =>
  uniqueList(value, 'id', SAVED_STATE_LIMITS.creations, (item) => {
    const { id, name, head, body, tail, colour, pattern, patternColour, created, updated } = item;
    if (!shortText(id) || !shortText(name) || !shortText(head) || !shortText(body)) return;
    if (!shortText(tail) || !shortText(pattern) || !isColour(colour) || !isColour(patternColour))
      return;
    if (!isoDate(created) || !isoDate(updated)) return;
    return { id, name, head, body, tail, colour, pattern, patternColour, created, updated };
  });

const paintings = (value: unknown): Painting[] =>
  uniqueList(value, 'id', SAVED_STATE_LIMITS.paintings, (item) => {
    const { id, creatureId, colours, created } = item;
    if (!shortText(id) || !shortText(creatureId) || !isoDate(created) || !isRecord(colours)) return;
    const clean: Record<string, string> = {};
    for (const [part, colour] of Object.entries(colours)) {
      if (shortText(part) && isColour(colour)) clean[part] = colour;
    }
    return { id, creatureId, colours: clean, created };
  });

const volcanoes = (value: unknown): SavedVolcano[] =>
  uniqueList(value, 'id', SAVED_STATE_LIMITS.volcanoes, (item) => {
    const { id, name, params, created, updated } = item;
    if (!shortText(id) || !shortText(name) || !isoDate(created) || !isoDate(updated)) return;
    if (!isRecord(params) || !isVolcanoTypeId(params.type)) return;
    return { id, name, params: clampParams(params), created, updated };
  });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Turns anything read from storage into a valid SavedState. Unknown or wrongly typed fields fall
 * back to their defaults, so a damaged save can never crash the app.
 */
export function sanitize(input: unknown): SavedState {
  const defaults = defaultSavedState();
  if (!isRecord(input)) return defaults;
  const settings = isRecord(input.settings) ? input.settings : {};
  const progress = isRecord(input.progress) ? input.progress : {};
  const pick = <K extends keyof Settings>(key: K, valid: (value: unknown) => boolean) =>
    (valid(settings[key]) ? settings[key] : defaults.settings[key]) as Settings[K];
  const isBool = (value: unknown) => typeof value === 'boolean';
  const isBoolOrNull = (value: unknown) => value === null || typeof value === 'boolean';
  return {
    settings: {
      name: pick('name', (v) => typeof v === 'string' && v.length <= 40),
      level: pick('level', (v) => v === 'easy' || v === 'expert'),
      sound: pick('sound', isBool),
      muted: pick('muted', isBool),
      volume: pick(
        'volume',
        (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1,
      ),
      ambient: pick('ambient', isBool),
      voice: pick('voice', isVoiceId),
      speechRate: pick('speechRate', (v) => typeof v === 'number' && v >= 0.5 && v <= 2),
      autoRotate: pick('autoRotate', isBool),
      highContrast: pick('highContrast', isBoolOrNull),
      reducedMotion: pick('reducedMotion', isBoolOrNull),
      dyslexiaFont: pick('dyslexiaFont', isBool),
      arIntroSeen: pick('arIntroSeen', isBool),
      childHeightCm: pick(
        'childHeightCm',
        (v) =>
          typeof v === 'number' &&
          Number.isFinite(v) &&
          v >= CHILD_HEIGHT_RANGE_CM.min &&
          v <= CHILD_HEIGHT_RANGE_CM.max,
      ),
      adaptive: pick('adaptive', isBool),
      showLabels: pick('showLabels', isBool),
      habitat: pick('habitat', isBool),
    },
    progress: {
      creaturesMet: stringList(progress.creaturesMet),
      favourites: stringList(progress.favourites),
      quizzesCompleted: wholeNumber(progress.quizzesCompleted)
        ? (progress.quizzesCompleted as number)
        : 0,
      quizBests: quizBests(progress.quizBests),
      stickers: earnedList(progress.stickers),
      badges: earnedList(progress.badges),
      gamesWon: wholeNumber(progress.gamesWon) ? (progress.gamesWon as number) : 0,
      gameWins: gameWins(progress.gameWins),
      streak: streak(progress.streak),
      park: park(progress.park),
      creations: creations(progress.creations),
      paintings: paintings(progress.paintings),
      volcanoes: volcanoes(progress.volcanoes),
    },
  };
}
