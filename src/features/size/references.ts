/**
 * Size comparison maths (PRD §8.3). Everything is in metres, and the 3D scene uses these numbers
 * directly, so Creatures and reference objects are drawn at true relative scale.
 */
import type { Creature } from '../../data/schema';
import { DEFAULT_CHILD_HEIGHT_CM } from '../../lib/storage/state';

export type ReferenceId = 'human' | 'child' | 'bus' | 'house' | 'goal';

export interface Reference {
  id: ReferenceId;
  /** Used in sentences: "as tall as {name}". */
  name: string;
  label: string;
  /** Side-on width in metres (how long it is from left to right). */
  lengthM: number;
  heightM: number;
  /** Depth front to back. */
  depthM: number;
  /** Compare by height (people, houses) or by length (vehicles, goals). */
  compareBy: 'height' | 'length';
  /**
   * The 3D model under public/, normalised by scripts/models/blender/reference/normalise.py:
   * length along +X, front facing +Z (the camera), feet on the ground. The sizes above are its
   * measured bounding box, so the scene can scale it by `compareBy` and every number stays true.
   */
  model: string;
  /** Id of the model's Credit in credits.json. */
  credit: string;
}

/** Default "A Child" height (a typical seven-year-old) until a grown-up sets one behind the Parent gate (S3). */
export const DEFAULT_CHILD_HEIGHT_M = DEFAULT_CHILD_HEIGHT_CM / 100;

export const REFERENCES: Reference[] = [
  {
    id: 'human',
    name: 'a grown-up',
    label: 'Grown-up',
    lengthM: 0.57,
    heightM: 1.75,
    depthM: 0.3,
    compareBy: 'height',
    model: 'models/reference/grown-up.glb',
    credit: 'jetsu-man-in-suit',
  },
  {
    id: 'child',
    name: 'a child',
    label: 'A Child',
    lengthM: 0.44,
    heightM: DEFAULT_CHILD_HEIGHT_M,
    depthM: 0.36,
    compareBy: 'height',
    model: 'models/reference/child.glb',
    credit: 'deepanshu-zhakaas-kid-character',
  },
  {
    id: 'bus',
    name: 'a double-decker bus',
    label: 'Bus',
    lengthM: 7.9,
    heightM: 4.1,
    depthM: 2.88,
    compareBy: 'length',
    model: 'models/reference/bus.glb',
    credit: 'renekoh-aec-regent-iii',
  },
  {
    id: 'house',
    name: 'a house',
    label: 'House',
    lengthM: 5.24,
    heightM: 9,
    depthM: 6.18,
    compareBy: 'height',
    model: 'models/reference/house.glb',
    credit: 'giyop-brick-house',
  },
  {
    id: 'goal',
    name: 'a football goal',
    label: 'Football goal',
    lengthM: 7.32,
    heightM: 2.49,
    depthM: 2.41,
    compareBy: 'length',
    model: 'models/reference/football-goal.glb',
    credit: 'minahilimran-football-goal',
  },
];

export const getReference = (id: string | null | undefined) =>
  REFERENCES.find((reference) => reference.id === id);

/**
 * The references with "A Child" at the height a grown-up set (S3). The model is scaled evenly,
 * so their width and depth grow with their height and the figure keeps the same shape.
 */
export function referencesFor(childHeightCm: number): Reference[] {
  const heightM = childHeightCm / 100;
  const factor = heightM / DEFAULT_CHILD_HEIGHT_M;
  return REFERENCES.map((reference) =>
    reference.id === 'child'
      ? {
          ...reference,
          heightM,
          lengthM: +(reference.lengthM * factor).toFixed(3),
          depthM: +(reference.depthM * factor).toFixed(3),
        }
      : reference,
  );
}

/** A family car, used for the "As long as 3 cars" sentence. */
export const CAR_LENGTH_M = 4.2;

/** Rounds to a friendly number: halves below 10, whole numbers above. */
export function friendlyNumber(value: number): string {
  if (value >= 10) return String(Math.round(value));
  const half = Math.round(value * 2) / 2;
  return Number.isInteger(half) ? String(half) : half.toFixed(1);
}

function ratioSentence(ratio: number, measure: 'tall' | 'long', name: string) {
  if (ratio >= 0.85 && ratio <= 1.15) return `About as ${measure} as ${name}`;
  if (ratio > 1.15) return `About ${friendlyNumber(ratio)} times as ${measure} as ${name}`;
  const inverse = 1 / ratio;
  const smaller = measure === 'tall' ? 'tall' : 'long';
  return `${capitalise(name)} is about ${friendlyNumber(inverse)} times as ${smaller}`;
}

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** The comparison with the chosen reference, for example "About 3 times as tall as a child". */
export function compareSentence(creature: Pick<Creature, 'size'>, reference: Reference): string {
  if (reference.compareBy === 'height') {
    return ratioSentence(creature.size.heightM / reference.heightM, 'tall', reference.name);
  }
  return ratioSentence(creature.size.lengthM / reference.lengthM, 'long', reference.name);
}

/** "As long as 3 cars" (S1). */
export function carsSentence(creature: Pick<Creature, 'size'>): string {
  const cars = creature.size.lengthM / CAR_LENGTH_M;
  if (cars < 0.75) return 'Shorter than a car';
  const count = friendlyNumber(cars);
  return `As long as ${count} ${count === '1' ? 'car' : 'cars'}`;
}

/** One thing standing in a size row: a Creature model or a reference object. */
export type SizeItem =
  | {
      kind: 'creature';
      id: string;
      label: string;
      url: string;
      lengthM: number;
      heightM: number;
    }
  | { kind: 'reference'; id: string; label: string; reference: Reference };

export const itemLength = (item: SizeItem) =>
  item.kind === 'creature' ? item.lengthM : item.reference.lengthM;
export const itemHeight = (item: SizeItem) =>
  item.kind === 'creature' ? item.heightM : item.reference.heightM;

export interface Placed {
  item: SizeItem;
  /** Centre of the item along the row (x, metres). */
  x: number;
  /** Side-on length in metres, exactly the item's true length. */
  width: number;
  height: number;
}

/** Lines items up side by side on the ground, left to right, with a gap between them. */
export function layoutRow(items: SizeItem[]): { placed: Placed[]; width: number; height: number } {
  const longest = Math.max(1, ...items.map(itemLength));
  const gap = Math.max(1, longest * 0.15);
  let cursor = 0;
  const placed = items.map((item) => {
    const width = itemLength(item);
    const x = cursor + width / 2;
    cursor += width + gap;
    return { item, x, width, height: itemHeight(item) };
  });
  const total = Math.max(0, cursor - gap);
  // Centre the whole row on x = 0.
  placed.forEach((p) => (p.x -= total / 2));
  return { placed, width: total, height: Math.max(0, ...placed.map((p) => p.height)) };
}

/** Uniform scale that makes a loaded model exactly `lengthM` long along its length axis. */
export const modelScale = (modelLength: number, lengthM: number) =>
  modelLength > 0 ? lengthM / modelLength : 1;

/** Camera distance that fits a width × height row in view, with a margin. */
export function frameDistance(width: number, height: number, fovDeg: number, aspect: number) {
  const fov = (fovDeg * Math.PI) / 180;
  const forHeight = height / 2 / Math.tan(fov / 2);
  const forWidth = width / 2 / (Math.tan(fov / 2) * Math.max(aspect, 0.1));
  return Math.max(forHeight, forWidth) * 1.25 + 1;
}

export type LineupSort = 'length' | 'height' | 'weight';

/** Sorts Creatures smallest to largest by the chosen measure (S2). */
export function sortLineup<T extends Pick<Creature, 'size' | 'name'>>(list: T[], by: LineupSort) {
  const value = (creature: T) =>
    by === 'length'
      ? creature.size.lengthM
      : by === 'height'
        ? creature.size.heightM
        : creature.size.weightKg;
  return [...list].sort((a, b) => value(a) - value(b) || a.name.localeCompare(b.name));
}

/** Lineups use the lighter LOD model where one exists, to keep the frame rate up (S2, §10.4). */
export const lineupModel = (creature: Pick<Creature, 'models'>) =>
  creature.models.life.lod ?? creature.models.life.file;
