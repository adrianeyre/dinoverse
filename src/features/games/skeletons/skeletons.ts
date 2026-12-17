/**
 * Self-drawn skeletons for Fossil Dig (G1) and Build a Dinosaur (G2). Each skeleton is split
 * into named bones. A bone knows where it goes in the common 640×360 viewBox, its friendly name
 * (Easy), its proper name and a short explanation (Expert), and a kind hint for when it is put
 * in the wrong place. The drawings are simple and friendly rather than exact.
 */
import { creatures, getCreature } from '../../../data';
import type { Level } from '../../../lib/storage/state';
import { bone, COMMON, hole, type Bone, type Skeleton } from './bone-kit';
import { generateSkeleton } from './generated';
import { chain, leg, ribcage, yAt, type Point, type Shape } from './shapes';

export { VIEW_HEIGHT, VIEW_WIDTH, type Bone, type Skeleton } from './bone-kit';

const steps = (from: number, to: number, step: number) =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

/** Ribs are longest in the middle of the body. */
const bellyDepth = (from: number, to: number, deepest: number) => (x: number) => {
  const t = (x - from) / (to - from);
  return deepest * (0.65 + 0.35 * Math.sin(Math.PI * t));
};

const rexSpine: Point[] = [
  [262, 166],
  [330, 142],
  [420, 150],
];

const tyrannosaurus: Skeleton = {
  creatureId: 'tyrannosaurus-rex',
  bones: [
    bone(
      'tail',
      COMMON.tail,
      chain(
        [
          [256, 172],
          [190, 172],
          [120, 180],
          [40, 200],
        ],
        11,
        11,
        4,
      ),
      {
        easy: true,
      },
    ),
    bone('ribs', COMMON.ribs, ribcage(rexSpine, steps(300, 400, 24), bellyDepth(300, 400, 74)), {
      easy: true,
    }),
    bone(
      'hips',
      COMMON.hips,
      [
        {
          type: 'fill',
          points: [
            [258, 168],
            [296, 160],
            [318, 176],
            [308, 200],
            [284, 214],
            [262, 200],
          ],
        },
      ],
      { where: 'at the top of the back leg' },
    ),
    bone(
      'thigh',
      {
        ...COMMON.backLeg,
        label: 'Thigh bone',
        expertName: 'Femur',
        looksLike: 'a thigh bone',
        hint: 'The thigh bone goes just under the hips.',
      },
      leg(
        [
          [292, 196],
          [308, 232],
          [304, 262],
        ],
        18,
      ),
      { easy: true },
    ),
    bone(
      'shin',
      {
        ...COMMON.backLeg,
        label: 'Lower leg and foot',
        expertName: 'Tibia and foot bones',
        explain: 'The tibia is the shin bone. Long toes spread the weight on the ground.',
        looksLike: 'a lower leg and foot',
        hint: 'The lower leg goes under the thigh bone, down to the ground.',
        where: 'at the bottom of the back leg',
      },
      leg(
        [
          [304, 262],
          [318, 292],
          [312, 316],
        ],
        13,
        46,
      ),
    ),
    bone(
      'arm',
      {
        ...COMMON.frontLeg,
        label: 'Tiny arm',
        expertName: 'Humerus and arm',
        explain: 'T. rex arms were short but strong, with two fingers on each hand.',
        looksLike: 'a tiny arm',
        hint: 'The tiny arms go at the front of the chest.',
        where: 'at the front of the chest',
      },
      leg(
        [
          [438, 190],
          [454, 204],
          [448, 220],
        ],
        8,
      ),
    ),
    bone(
      'neck',
      COMMON.neck,
      chain(
        [
          [422, 152],
          [450, 140],
          [478, 128],
        ],
        4,
        10,
        9,
      ),
    ),
    bone(
      'skull',
      COMMON.skull,
      [
        {
          type: 'stroke',
          points: [
            [500, 148],
            [540, 162],
            [586, 150],
          ],
          width: 9,
        },
        {
          type: 'fill',
          points: [
            [478, 118],
            [505, 96],
            [548, 90],
            [588, 100],
            [604, 118],
            [596, 136],
            [560, 142],
            [520, 148],
            [488, 142],
          ],
        },
        hole([548, 112], 7),
        hole([516, 122], 9),
        hole([586, 114], 4),
      ],
      { easy: true, explain: 'A T. rex skull is huge, with deep holes that made it lighter.' },
    ),
  ],
};

const triceratopsSpine: Point[] = [
  [192, 168],
  [310, 124],
  [440, 160],
];

const triceratops: Skeleton = {
  creatureId: 'triceratops',
  bones: [
    bone(
      'tail',
      COMMON.tail,
      chain(
        [
          [195, 172],
          [140, 182],
          [95, 196],
          [50, 214],
        ],
        9,
        10,
        4,
      ),
      {
        easy: true,
      },
    ),
    bone(
      'ribs',
      COMMON.ribs,
      ribcage(triceratopsSpine, steps(236, 410, 29), bellyDepth(236, 410, 84)),
      { easy: true },
    ),
    bone('hips', COMMON.hips, [
      {
        type: 'fill',
        points: [
          [198, 160],
          [240, 150],
          [262, 168],
          [252, 192],
          [222, 200],
          [200, 186],
        ],
      },
    ]),
    bone(
      'back-leg',
      COMMON.backLeg,
      leg(
        [
          [230, 192],
          [244, 252],
          [234, 316],
        ],
        18,
        36,
      ),
    ),
    bone(
      'front-leg',
      COMMON.frontLeg,
      leg(
        [
          [394, 200],
          [400, 262],
          [392, 316],
        ],
        16,
        32,
      ),
    ),
    bone(
      'frill',
      {
        label: 'Horns and frill',
        expertName: 'Horn cores and frill',
        explain:
          'The bony frill and horn cores were covered in skin and horn, a bit like your fingernails.',
        looksLike: 'some horns and a frill',
        hint: 'The frill fans out behind the head, and the horns point forwards.',
        where: 'at the front, above the head',
      },
      [
        {
          type: 'fill',
          points: [
            [452, 184],
            [438, 142],
            [456, 108],
            [490, 102],
            [506, 130],
            [496, 164],
          ],
        },
        hole([470, 136], 7),
        {
          type: 'stroke',
          points: [
            [520, 166],
            [548, 140],
            [578, 122],
          ],
          width: 9,
        },
        {
          type: 'stroke',
          points: [
            [568, 184],
            [582, 166],
          ],
          width: 8,
        },
      ],
      { easy: true },
    ),
    bone(
      'skull',
      COMMON.skull,
      [
        {
          type: 'fill',
          points: [
            [462, 182],
            [492, 162],
            [532, 164],
            [566, 178],
            [588, 200],
            [570, 212],
            [540, 214],
            [500, 210],
            [470, 202],
          ],
        },
        hole([516, 182], 7),
        hole([560, 194], 4),
      ],
      { easy: true, explain: 'Triceratops had a beak at the front for snipping tough plants.' },
    ),
  ],
};

const stegosaurusSpine: Point[] = [
  [200, 172],
  [300, 120],
  [438, 188],
];

const plate = (x: number, height: number): Shape => {
  const y = yAt(stegosaurusSpine, x) - 4;
  return {
    type: 'fill',
    points: [
      [x - 15, y + 4],
      [x - 6, y - height],
      [x + 9, y - height * 0.75],
      [x + 15, y + 4],
    ],
  };
};

const stegosaurus: Skeleton = {
  creatureId: 'stegosaurus',
  bones: [
    bone(
      'plates',
      {
        label: 'Back plates',
        expertName: 'Plates (osteoderms)',
        explain: 'Osteoderms are bones that grow in the skin. Stegosaurus had two rows of them.',
        looksLike: 'some back plates',
        hint: 'The plates stand up in a row along the top of the back.',
        where: 'along the top of the back',
      },
      [
        plate(226, 38),
        plate(262, 58),
        plate(300, 70),
        plate(340, 66),
        plate(378, 52),
        plate(414, 34),
      ],
      { easy: true },
    ),
    bone(
      'tail',
      COMMON.tail,
      chain(
        [
          [202, 176],
          [150, 182],
          [100, 186],
          [58, 186],
        ],
        9,
        10,
        5,
      ),
      {
        easy: true,
      },
    ),
    bone(
      'spikes',
      {
        label: 'Tail spikes',
        expertName: 'Thagomizer',
        explain: 'The four tail spikes are called a thagomizer. They kept hungry hunters away.',
        looksLike: 'some tail spikes',
        hint: 'The spikes go at the very tip of the tail.',
        where: 'at the tip of the tail',
      },
      [
        {
          type: 'stroke',
          points: [
            [88, 180],
            [66, 146],
          ],
          width: 8,
        },
        {
          type: 'stroke',
          points: [
            [104, 180],
            [94, 142],
          ],
          width: 8,
        },
        {
          type: 'stroke',
          points: [
            [80, 192],
            [54, 222],
          ],
          width: 8,
        },
        {
          type: 'stroke',
          points: [
            [98, 192],
            [86, 228],
          ],
          width: 8,
        },
      ],
    ),
    bone(
      'ribs',
      COMMON.ribs,
      ribcage(stegosaurusSpine, steps(236, 416, 30), bellyDepth(236, 416, 80)),
      { easy: true },
    ),
    bone('hips', COMMON.hips, [
      {
        type: 'fill',
        points: [
          [205, 160],
          [248, 150],
          [272, 170],
          [262, 196],
          [230, 204],
          [208, 188],
        ],
      },
    ]),
    bone(
      'back-leg',
      COMMON.backLeg,
      leg(
        [
          [245, 194],
          [258, 255],
          [246, 316],
        ],
        18,
        36,
      ),
    ),
    bone(
      'front-leg',
      {
        ...COMMON.frontLeg,
        explain: 'Stegosaurus had short front legs, so its head stayed low, near the plants.',
      },
      leg(
        [
          [404, 206],
          [410, 262],
          [402, 316],
        ],
        14,
        30,
      ),
    ),
    bone(
      'neck',
      COMMON.neck,
      chain(
        [
          [440, 192],
          [470, 204],
          [500, 213],
          [522, 220],
        ],
        4,
        9,
        7,
      ),
    ),
    bone(
      'skull',
      COMMON.skull,
      [
        {
          type: 'fill',
          points: [
            [528, 222],
            [552, 210],
            [582, 214],
            [598, 226],
            [580, 237],
            [540, 237],
          ],
        },
        hole([558, 221], 5),
      ],
      { easy: true, explain: 'Stegosaurus had a long, narrow skull and a very small brain.' },
    ),
  ],
};

const brachiosaurusSpine: Point[] = [
  [236, 190],
  [330, 150],
  [428, 160],
];

const brachiosaurus: Skeleton = {
  creatureId: 'brachiosaurus',
  bones: [
    bone(
      'tail',
      COMMON.tail,
      chain(
        [
          [232, 195],
          [180, 205],
          [125, 218],
          [70, 232],
        ],
        9,
        11,
        4,
      ),
      {
        easy: true,
        hint: 'Tail bones go at the back, behind the hips.',
      },
    ),
    bone(
      'ribs',
      COMMON.ribs,
      ribcage(brachiosaurusSpine, steps(262, 410, 28), bellyDepth(262, 410, 80)),
      { easy: true },
    ),
    bone('hips', COMMON.hips, [
      {
        type: 'fill',
        points: [
          [228, 178],
          [268, 170],
          [290, 188],
          [280, 212],
          [250, 218],
          [230, 204],
        ],
      },
    ]),
    bone(
      'back-leg',
      COMMON.backLeg,
      leg(
        [
          [262, 206],
          [272, 262],
          [262, 316],
        ],
        18,
        36,
      ),
    ),
    bone(
      'front-leg',
      {
        ...COMMON.frontLeg,
        explain: 'Brachiosaurus had longer front legs than back legs, like a giraffe.',
      },
      leg(
        [
          [402, 182],
          [410, 252],
          [402, 316],
        ],
        18,
        36,
      ),
    ),
    bone(
      'neck',
      {
        ...COMMON.neck,
        label: 'Long neck',
        looksLike: 'a long neck',
        hint: 'The long neck reaches up from the front of the body to the head.',
        explain: 'Each neck vertebra was full of air spaces, so the long neck was lighter.',
      },
      chain(
        [
          [426, 160],
          [462, 120],
          [492, 86],
          [516, 62],
        ],
        9,
        12,
        7,
      ),
      { easy: true, where: 'reaching up from the front of the body' },
    ),
    bone(
      'skull',
      COMMON.skull,
      [
        {
          type: 'fill',
          points: [
            [520, 54],
            [546, 38],
            [576, 40],
            [594, 52],
            [584, 64],
            [548, 68],
            [526, 64],
          ],
        },
        hole([556, 50], 5),
        hole([536, 50], 4),
      ],
      {
        easy: true,
        where: 'at the very top, at the front',
        explain: 'Brachiosaurus had a small skull with chisel-shaped teeth for stripping leaves.',
      },
    ),
  ],
};

/** The hand-drawn skeletons, with art made bone by bone. */
export const SKELETONS: readonly Skeleton[] = [
  tyrannosaurus,
  triceratops,
  stegosaurus,
  brachiosaurus,
];

let everySkeleton: Skeleton[] | undefined;

/**
 * A skeleton for every Creature: the hand-drawn ones, plus one drawn from the body plan in
 * skeleton-plans.json for everyone else. Both games pick from these.
 */
export function allSkeletons(): readonly Skeleton[] {
  everySkeleton ??= creatures.flatMap((creature) => {
    const skeleton =
      SKELETONS.find((s) => s.creatureId === creature.id) ?? generateSkeleton(creature);
    return skeleton ? [skeleton] : [];
  });
  return everySkeleton;
}

export const getSkeleton = (creatureId: string | undefined) =>
  allSkeletons().find((skeleton) => skeleton.creatureId === creatureId);

/** The bones the child finds or places at this Level. Easy uses about four; Expert uses all. */
export function bonesForLevel(skeleton: Skeleton, level: Level): Bone[] {
  return level === 'easy' ? skeleton.bones.filter((b) => b.easy) : [...skeleton.bones];
}

/** A bone's name at this Level: friendly for Easy, the proper name for Expert. */
export const boneName = (bone: Bone, level: Level) =>
  level === 'easy' ? bone.label : bone.expertName;

/** Skeletons whose Creature is in the roster, so there is a picture and a page to link to. */
export const playableSkeletons = () => allSkeletons().filter((s) => getCreature(s.creatureId));

/** The name children know the Creature by: its nickname where it has one ("T. rex"). */
export function creatureName(skeleton: Skeleton) {
  const creature = getCreature(skeleton.creatureId);
  return creature?.nickname ?? creature?.name ?? skeleton.creatureId;
}
