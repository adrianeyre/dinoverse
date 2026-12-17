/**
 * The parts every skeleton is made of, shared by the hand-drawn skeletons (skeletons.ts) and the
 * ones drawn from a body plan (generated.ts): the frame, the Bone and Skeleton types, the common
 * bone words and the helper that boxes a bone.
 */
import { boxOf, type Box, type Point, type Shape } from './shapes';

/** The width and height of the frame every bone is drawn in. */
export const VIEW_WIDTH = 640;
export const VIEW_HEIGHT = 360;

export interface Bone {
  id: string;
  /** Friendly name for Easy, for example "Thigh bone". */
  label: string;
  /** Proper name for Expert, for example "Femur". */
  expertName: string;
  /** One short sentence about the bone, shown at Expert. */
  explain: string;
  /** What the bone looks like, for a gentle hint: "a tail bone". */
  looksLike: string;
  /** Where this kind of bone goes: "Tail bones go at the back to balance the head." */
  hint: string;
  /** Where its space is on the skeleton, for screen readers: "at the back". */
  where: string;
  /** Easy games use only the bones marked `easy` (about four); the rest are already in place. */
  easy: boolean;
  shapes: Shape[];
  /** Where the bone sits in the 640×360 frame. */
  box: Box;
  centre: Point;
}

export interface Skeleton {
  /** The Creature's id, so the game can show its picture and link to its page. */
  creatureId: string;
  /** Bones in drawing order (back to front). */
  bones: Bone[];
}

export type BoneText = Omit<Bone, 'id' | 'shapes' | 'box' | 'centre' | 'easy'>;

/** The words for the bones most skeletons share. A skeleton can change any of them. */
export const COMMON = {
  skull: {
    label: 'Head',
    expertName: 'Skull',
    explain: 'The skull holds the brain, the eyes and the teeth.',
    looksLike: 'a head',
    hint: 'The head goes at the very front.',
    where: 'at the very front',
  },
  neck: {
    label: 'Neck bones',
    expertName: 'Neck vertebrae',
    explain: 'Vertebrae are the little bones of the backbone. Neck vertebrae let the neck bend.',
    looksLike: 'some neck bones',
    hint: 'Neck bones join the head to the body.',
    where: 'between the front and the middle',
  },
  ribs: {
    label: 'Back and ribs',
    expertName: 'Ribs and backbone',
    explain: 'The ribs make a cage that keeps the heart and lungs safe.',
    looksLike: 'a back with ribs',
    hint: 'The ribs go in the middle, under the backbone.',
    where: 'in the middle',
  },
  hips: {
    label: 'Hip bones',
    expertName: 'Pelvis',
    explain: 'The pelvis joins the back legs to the backbone.',
    looksLike: 'a hip bone',
    hint: 'Hip bones sit at the top of the back legs.',
    where: 'above the back legs',
  },
  frontLeg: {
    label: 'Front leg',
    expertName: 'Humerus and front leg',
    explain: 'The humerus is the top bone of the front leg, like the bone in your upper arm.',
    looksLike: 'a front leg',
    hint: 'Front legs go under the front of the body.',
    where: 'under the front of the body',
  },
  backLeg: {
    label: 'Back leg',
    expertName: 'Femur and back leg',
    explain:
      'The femur is the thigh bone. It is the biggest bone in the leg and carries the weight.',
    looksLike: 'a back leg',
    hint: 'Back legs go under the hips, down to the ground.',
    where: 'under the hips',
  },
  tail: {
    label: 'Tail bones',
    expertName: 'Tail vertebrae',
    explain: 'Tail vertebrae get smaller and smaller towards the tip of the tail.',
    looksLike: 'a tail bone',
    hint: 'Tail bones go at the back to balance the head.',
    where: 'at the back',
  },
} satisfies Record<string, BoneText>;

export function bone(
  id: string,
  text: BoneText,
  shapes: Shape[],
  options: { easy?: boolean } & Partial<BoneText> = {},
): Bone {
  const { easy = false, ...overrides } = options;
  const box = boxOf(shapes);
  return {
    id,
    ...text,
    ...overrides,
    easy,
    shapes,
    box,
    centre: [box.x + box.width / 2, box.y + box.height / 2],
  };
}

export const hole = (at: Point, r: number): Shape => ({ type: 'hole', at, r });
