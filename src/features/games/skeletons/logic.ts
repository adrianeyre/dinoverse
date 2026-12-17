/** Pure rules shared by the skeleton games: snapping, slot matching and gentle hints. */
import type { Level } from '../../../lib/storage/state';
import type { Point } from './shapes';
import { boneName, VIEW_HEIGHT, VIEW_WIDTH, type Bone } from './skeletons';

/**
 * How close (in 640×360 frame units) a dropped bone must be to its place to snap in. Generous
 * for small fingers: on a 360px-wide phone, 90 units is about 50px.
 */
export const SNAP_DISTANCE: Record<Level, number> = { easy: 110, expert: 90 };

export const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** True when a bone dropped at `point` is close enough to its place to snap in. */
export const snapsInto = (point: Point, bone: Bone, level: Level) =>
  distance(point, bone.centre) <= SNAP_DISTANCE[level];

/** Turns a point on the screen into a point in the 640×360 frame of a board on the screen. */
export function toFramePoint(
  point: { x: number; y: number },
  rect: { left: number; top: number; width: number; height: number },
): Point {
  return [
    ((point.x - rect.left) / Math.max(1, rect.width)) * VIEW_WIDTH,
    ((point.y - rect.top) / Math.max(1, rect.height)) * VIEW_HEIGHT,
  ];
}

export interface SlotResult {
  fits: boolean;
  message: string;
}

/**
 * What happens when `bone` is put in the space for `slot`. Feedback is always kind: no "wrong",
 * just what the bone looks like and where that kind of bone goes.
 */
export function tryBone(bone: Bone, slot: Bone, level: Level): SlotResult {
  if (bone.id === slot.id) return { fits: true, message: placedMessage(bone, level) };
  return { fits: false, message: notQuite(bone) };
}

export const notQuite = (bone: Bone) =>
  `Not quite! That looks like ${bone.looksLike}. ${bone.hint}`;

export function placedMessage(bone: Bone, level: Level) {
  const said = `Yes! You put the ${nameInSentence(boneName(bone, level))} in the right place.`;
  return level === 'easy' ? said : `${said} ${bone.explain}`;
}

/** "Femur" → "femur" for the middle of a sentence. */
export const nameInSentence = (name: string) => name[0]!.toLowerCase() + name.slice(1);

/** Slots drawn smallest last, so small slots sit on top of big ones they overlap. */
export const bySizeLargestFirst = (bones: readonly Bone[]) =>
  [...bones].sort((a, b) => b.box.width * b.box.height - a.box.width * a.box.height);
