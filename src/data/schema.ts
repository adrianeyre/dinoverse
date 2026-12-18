/**
 * Runtime schema and TypeScript types for all Dinoverse content (PRD §9, ADR 0005).
 *
 * This module is shared by the app and by the CI gate scripts in `scripts/`, so it must stay
 * free of browser- or Vite-only code.
 */
import { z } from 'zod';
import { CONFIDENCE, DIETS, GROUPS, HABITATS } from './constants';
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
} from './volcano-params';

const kebabId = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'must be a lower-case kebab-case id');

/** A path relative to `public/`, for example `models/t-rex-life.glb`. */
const publicPath = (folder: 'models' | 'audio' | 'images', extensions: string[]) =>
  z
    .string()
    .refine((value) => value.startsWith(`${folder}/`), `must be a path under public/${folder}/`)
    .refine(
      (value) => extensions.some((ext) => value.toLowerCase().endsWith(ext)),
      `must end with ${extensions.join(' or ')}`,
    );

const nonEmptyText = z.string().trim().min(1, 'must not be empty');

export { CONFIDENCE, DIETS, GROUPS };

const modelRef = z.strictObject({
  file: publicPath('models', ['.glb']),
  /** A lighter level-of-detail copy for mobile or slow devices and the size lineup (§10.4). */
  lod: publicPath('models', ['.glb']).optional(),
  /** A sharper copy for close-up study, used by the Skeleton explorer on capable devices. */
  hd: publicPath('models', ['.glb']).optional(),
  /**
   * A print-ready STL for 3D printing (C6), made by scripts/models/blender/print/. Only allowed
   * when the model's Credit has `print3d: true` (checked by npm run check:credits).
   */
  print: publicPath('models', ['.stl'])
    .refine(
      (value) => value.startsWith('models/print/'),
      '3D-print files live under public/models/print/',
    )
    .optional(),
  credit: nonEmptyText,
});

const arModel = z.strictObject({
  glb: publicPath('models', ['.glb']).refine(
    (value) => value.startsWith('models/ar/'),
    'AR models live under public/models/ar/',
  ),
  /** Hand-made USDZ, only as a documented per-Creature exception (ADR 0002). */
  usdz: publicPath('models', ['.usdz']).optional(),
  /** Overrides the default table-top scale of min(1, 0.6 / size.lengthM). */
  tableTopScale: z.number().positive().max(1).optional(),
});

const vector3 = z.tuple([z.number(), z.number(), z.number()]);

export const hotspotSchema = z.strictObject({
  id: kebabId,
  label: nonEmptyText,
  /** Position in the model's own coordinates (metres). */
  position: vector3,
  fact: nonEmptyText,
  /** Which model the hotspot belongs to. Defaults to both. */
  view: z.enum(['life', 'fossil']).optional(),
});

/**
 * A labelled bone on the Fossil model, shown by the Skeleton explorer (/skeleton). Unlike a
 * Hotspot, every bone label is on screen at once, joined to its bone by a leader line.
 */
export const boneSchema = z.strictObject({
  id: kebabId,
  /** The anatomical name, for example "Femur". */
  name: nonEmptyText,
  /** The everyday name, for example "Thigh bone". Leave out when it is the same. */
  common: nonEmptyText.optional(),
  /** A point on the bone, in the Fossil model's own coordinates (metres). */
  position: vector3,
  /** One short sentence about the bone. */
  fact: nonEmptyText,
});

/** An axis-aligned box in the Life model's own coordinates (metres). */
const paintBox = z
  .strictObject({ min: vector3, max: vector3 })
  .refine((box) => box.min.every((value, axis) => value <= box.max[axis]!), {
    message: 'min must not be greater than max on any axis',
    path: ['max'],
  });

/**
 * Paint-by-part regions for the Life model (C2). Each vertex of a paintable material belongs to
 * the first part whose boxes contain it; exactly one part has no boxes and takes everything else.
 */
export const paintSchema = z
  .strictObject({
    /** Names of the Life model's materials that can be painted, for example the skin. */
    materials: z.array(nonEmptyText).min(1),
    parts: z
      .array(
        z.strictObject({
          id: kebabId,
          label: nonEmptyText,
          boxes: z.array(paintBox).min(1).optional(),
        }),
      )
      .min(2),
  })
  .superRefine((paint, ctx) => {
    const ids = new Set<string>();
    paint.parts.forEach((part, index) => {
      if (ids.has(part.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['parts', index, 'id'],
          message: `duplicate paint part id "${part.id}"`,
        });
      }
      ids.add(part.id);
    });
    if (paint.parts.filter((part) => !part.boxes).length !== 1) {
      ctx.addIssue({
        code: 'custom',
        path: ['parts'],
        message: 'exactly one part must have no boxes (it takes everything else)',
      });
    }
  });

/**
 * A Creature sound (A1): its call or its footsteps, under public/audio/creatures/. Nobody has
 * heard a real one, so the site always shows the Honesty label "Scientists are not sure what it
 * sounded like" next to it. Made by `npm run audio:sounds -- --id <creature-id>`.
 */
const creatureSound = z.strictObject({
  file: publicPath('audio', ['.mp3', '.ogg', '.m4a']).refine(
    (value) => value.startsWith('audio/creatures/'),
    'Creature sounds live under public/audio/creatures/',
  ),
  /** The text alternative: what the sound is like, for anyone who cannot hear it. */
  description: nonEmptyText,
  /** Id of the Credit in credits.json that lists this file (CC0 or self-made, A5). */
  credit: nonEmptyText,
});

export const creatureSchema = z
  .strictObject({
    id: kebabId,
    name: nonEmptyText,
    nickname: nonEmptyText.optional(),
    pronunciation: z.strictObject({
      text: nonEmptyText,
      audio: publicPath('audio', ['.mp3', '.ogg', '.m4a', '.wav']).optional(),
    }),
    meaning: nonEmptyText,
    group: z.enum(GROUPS),
    diet: z.enum(DIETS),
    period: nonEmptyText,
    mya: z.strictObject({ from: z.number().positive(), to: z.number().nonnegative() }),
    regions: z.array(nonEmptyText).min(1),
    /** The habitat backdrop the 3D viewer can show it in (see habitats.ts). */
    habitat: z.enum(HABITATS).optional(),
    size: z.strictObject({
      lengthM: z.number().positive(),
      heightM: z.number().positive(),
      weightKg: z.number().positive(),
    }),
    stats: z.strictObject({
      speedKph: z.number().nonnegative(),
      biteForce: z.number().int().min(0).max(5),
      armour: z.number().int().min(0).max(5),
    }),
    facts: z.strictObject({
      easy: z.array(nonEmptyText).min(1),
      expert: z.array(nonEmptyText).min(1),
    }),
    confidence: z.strictObject({
      colour: z.enum(CONFIDENCE),
      sound: z.enum(CONFIDENCE),
      /** How it stood and moved, for Creatures whose reconstruction is still debated. */
      posture: z.enum(CONFIDENCE).optional(),
    }),
    image: z.strictObject({
      file: publicPath('images', ['.svg', '.png', '.jpg', '.jpeg', '.webp']),
      alt: nonEmptyText,
      credit: nonEmptyText,
    }),
    /** A drawing of its footprint, for the footprint games (G3, G5, G7). */
    footprint: z
      .strictObject({
        file: publicPath('images', ['.svg', '.png', '.jpg', '.jpeg', '.webp']),
        /** Describes the footprint without naming the Creature. */
        alt: nonEmptyText,
        /** Id of the Credit in credits.json that lists this file. */
        credit: nonEmptyText,
      })
      .optional(),
    /** Card picture rendered from the Life model by `npm run thumbnails` (§11.2). */
    thumbnail: publicPath('images', ['.png', '.jpg', '.jpeg', '.webp']).optional(),
    models: z.strictObject({
      life: modelRef,
      fossil: modelRef.optional(),
      /** True when Life and Fossil share scale and pose closely enough to crossfade (V9). */
      aligned: z.boolean().optional(),
    }),
    hotspots: z.array(hotspotSchema).default([]),
    /** Labelled bones on the Fossil model for the Skeleton explorer; needs `models.fossil`. */
    bones: z.array(boneSchema).optional(),
    /** A guess at its call and footsteps (A1). Creature pages and Guess the Dino play these. */
    sounds: z
      .strictObject({
        call: creatureSound.optional(),
        footsteps: creatureSound.optional(),
      })
      .optional(),
    /** Paint-by-part regions; only Creatures with this block offer paint mode (C2). */
    paint: paintSchema.optional(),
    quiz: z.array(nonEmptyText),
    tags: z.array(nonEmptyText),
    ar: z
      .strictObject({
        life: arModel.optional(),
        fossil: arModel.optional(),
        notes: z.string().optional(),
      })
      .optional(),
  })
  .superRefine((creature, ctx) => {
    if (creature.mya.from < creature.mya.to) {
      ctx.addIssue({
        code: 'custom',
        path: ['mya', 'from'],
        message: 'must be greater than or equal to mya.to (millions of years ago counts down)',
      });
    }
    if (creature.models.aligned && !creature.models.fossil) {
      ctx.addIssue({
        code: 'custom',
        path: ['models', 'aligned'],
        message: 'can only be true when a fossil model exists',
      });
    }
    if (creature.ar?.fossil && !creature.models.fossil) {
      ctx.addIssue({
        code: 'custom',
        path: ['ar', 'fossil'],
        message: 'needs a matching models.fossil entry',
      });
    }
    if (creature.bones && !creature.models.fossil) {
      ctx.addIssue({
        code: 'custom',
        path: ['bones'],
        message: 'needs a matching models.fossil entry',
      });
    }
    const boneIds = new Set<string>();
    creature.bones?.forEach((bone, index) => {
      if (boneIds.has(bone.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['bones', index, 'id'],
          message: `duplicate bone id "${bone.id}"`,
        });
      }
      boneIds.add(bone.id);
    });
    const ids = new Set<string>();
    creature.hotspots.forEach((hotspot, index) => {
      if (ids.has(hotspot.id)) {
        ctx.addIssue({
          code: 'custom',
          path: ['hotspots', index, 'id'],
          message: `duplicate hotspot id "${hotspot.id}"`,
        });
      }
      ids.add(hotspot.id);
    });
  });

const questionVariant = z
  .strictObject({
    text: nonEmptyText,
    options: z.array(nonEmptyText).min(2).max(6),
    answer: nonEmptyText,
  })
  .refine((variant) => variant.options.includes(variant.answer), {
    message: 'answer must be one of the options',
    path: ['answer'],
  });

/** A picture in a question (Q2): a silhouette, footprint or body part. */
export const questionPictureSchema = z.strictObject({
  file: publicPath('images', ['.svg', '.png', '.jpg', '.jpeg', '.webp']),
  /** Describes the picture without giving the answer away. */
  alt: nonEmptyText,
  /** Id of the Credit in credits.json that lists this file. */
  credit: nonEmptyText,
  /** Draw the picture as a solid black shape (for "whose shadow is this?" questions). */
  silhouette: z.boolean().optional(),
});

export const questionSchema = z
  .strictObject({
    id: kebabId,
    /** Creature ids this question is about. */
    creatures: z.array(kebabId).min(1),
    /** Every question has wording for both Levels (Q3). */
    easy: questionVariant,
    expert: questionVariant,
    hint: nonEmptyText,
    /** A picture shown with the question, for example a footprint (Q2). */
    picture: questionPictureSchema.optional(),
    /**
     * One picture per option, in option order (Q2). Both Levels must then have the same number
     * of options with the answer in the same position.
     */
    optionPictures: z.array(questionPictureSchema).min(2).max(6).optional(),
  })
  .superRefine((question, ctx) => {
    const pictures = question.optionPictures;
    if (!pictures) return;
    for (const level of ['easy', 'expert'] as const) {
      const variant = question[level];
      if (variant.options.length !== pictures.length) {
        ctx.addIssue({
          code: 'custom',
          path: ['optionPictures'],
          message: `needs one picture per ${level} option (${variant.options.length})`,
        });
      }
    }
    const easyAnswer = question.easy.options.indexOf(question.easy.answer);
    const expertAnswer = question.expert.options.indexOf(question.expert.answer);
    if (easyAnswer !== expertAnswer) {
      ctx.addIssue({
        code: 'custom',
        path: ['expert', 'answer'],
        message: 'must be in the same position as the easy answer when options have pictures',
      });
    }
  });

const statementVariant = z.strictObject({
  /** The statement the child decides is true or a fib. */
  text: nonEmptyText,
  /** Shown after answering. For a fib it kindly gives the true fact. */
  explanation: nonEmptyText,
});

/** A Fact or Fib? statement (G6), with wording for both Levels. */
export const statementSchema = z.strictObject({
  id: kebabId,
  /** Creature ids the statement is about. Empty for general statements. */
  creatures: z.array(kebabId),
  /** True for a fact, false for a fib. */
  fact: z.boolean(),
  easy: statementVariant,
  expert: statementVariant,
});

/**
 * Licences that allow sharing changed copies with no extra conditions beyond attribution, so a
 * solid, printable version can be offered as a download (C6). ShareAlike, NonCommercial and
 * NoDerivatives licences are deliberately not listed.
 */
export const PRINTABLE_LICENCES = ['CC0 1.0', 'CC BY 4.0', 'CC BY 3.0'] as const;

export const creditSchema = z
  .strictObject({
    id: nonEmptyText,
    title: nonEmptyText,
    author: nonEmptyText,
    /** Where the asset came from. Optional only for self-made assets. */
    sourceUrl: z.url().optional(),
    licence: nonEmptyText,
    /** Edits made to the original (decimation, re-posing...). "None" when unchanged. */
    modifications: nonEmptyText,
    selfMade: z.boolean().default(false),
    /** Files under public/ covered by this Credit, for example `models/t-rex-life.glb`. */
    files: z.array(nonEmptyText).min(1),
    /**
     * True when the licence lets us offer solid, 3D-printable copies of the model as downloads
     * (C6). Only licences in PRINTABLE_LICENCES qualify.
     */
    print3d: z.boolean().optional(),
  })
  .refine((credit) => credit.selfMade || credit.sourceUrl !== undefined, {
    message: 'is required unless the asset is self-made',
    path: ['sourceUrl'],
  })
  .refine(
    (credit) =>
      !credit.print3d ||
      credit.selfMade ||
      (PRINTABLE_LICENCES as readonly string[]).includes(credit.licence),
    {
      message:
        'can only be true for licences that allow changed copies to be shared (CC0 or CC BY)',
      path: ['print3d'],
    },
  );

export const BADGE_RULES = [
  'quizzes-completed',
  'games-won',
  'creatures-met',
  'stickers-collected',
  'streak-days',
  'volcanoes-saved',
] as const;

export const badgeSchema = z.strictObject({
  id: kebabId,
  name: nonEmptyText,
  /** A short picture for the Badge, such as an emoji (R1b). */
  icon: z.string().trim().min(1).max(16),
  description: nonEmptyText,
  rule: z.strictObject({
    type: z.enum(BADGE_RULES),
    count: z.number().int().positive(),
  }),
});

export const periodSchema = z
  .strictObject({
    id: kebabId,
    name: nonEmptyText,
    era: nonEmptyText,
    fromMya: z.number().positive(),
    toMya: z.number().nonnegative(),
  })
  .refine((period) => period.fromMya > period.toMya, {
    message: 'must be greater than toMya',
    path: ['fromMya'],
  });

export const regionSchema = z.strictObject({
  id: kebabId,
  name: nonEmptyText,
});

const slider = (id: keyof typeof SLIDER_RANGES) =>
  z.number().int().min(SLIDER_RANGES[id].min).max(SLIDER_RANGES[id].max);

/** What a Volcano type starts with (V-M1, V-M4). */
export const volcanoDefaultsSchema = z.strictObject({
  height: slider('height'),
  slope: slider('slope'),
  craterSize: slider('craterSize'),
  vents: z.number().int().min(VENT_RANGE.min).max(VENT_RANGE.max),
  rock: z.enum(ROCKS),
  lavaColour: z.enum(LAVA_COLOURS),
  runny: slider('runny'),
  amount: slider('amount'),
  eruption: z.enum(ERUPTION_STYLES),
});

/** A whole Volcano's parameters (V-M4, V-M6): what is saved and rebuilt exactly. */
export const volcanoParamsSchema = volcanoDefaultsSchema.extend({
  type: z.enum(VOLCANO_TYPE_IDS),
  snowCap: z.boolean(),
  setting: z.enum(VOLCANO_SETTINGS),
  night: z.boolean(),
  scaleDinosaur: z.boolean(),
  seed: z.number().int().min(0).max(SEED_MAX),
  generatorVersion: z.number().int().min(1).max(GENERATOR_VERSION),
});

/** One real-world Volcano type, a starting point in Volcano Maker (V-M1). */
export const volcanoTypeSchema = z.strictObject({
  id: z.enum(VOLCANO_TYPE_IDS),
  name: nonEmptyText,
  /** A short plural for descriptions, for example "shield volcano". */
  shortName: nonEmptyText,
  /** One short fact at each Level. */
  easy: nonEmptyText,
  expert: nonEmptyText,
  /** A real volcano of this type. */
  example: z.strictObject({ name: nonEmptyText, place: nonEmptyText }),
  defaults: volcanoDefaultsSchema,
});

export const volcanoTypesFileSchema = z
  .array(volcanoTypeSchema)
  .refine(
    (types) =>
      VOLCANO_TYPE_IDS.every((id) => types.filter((type) => type.id === id).length === 1) &&
      types.length === VOLCANO_TYPE_IDS.length,
    { message: `must hold each Volcano type exactly once: ${VOLCANO_TYPE_IDS.join(', ')}` },
  );

export const questionsFileSchema = z.array(questionSchema);
export const statementsFileSchema = z.array(statementSchema);
export const creditsFileSchema = z.array(creditSchema);
export const badgesFileSchema = z.array(badgeSchema);
export const periodsFileSchema = z.array(periodSchema);
export const regionsFileSchema = z.array(regionSchema);

export type Creature = z.infer<typeof creatureSchema>;
export type CreatureInput = z.input<typeof creatureSchema>;
export type Hotspot = z.infer<typeof hotspotSchema>;
export type Bone = z.infer<typeof boneSchema>;
export type PaintRegions = z.infer<typeof paintSchema>;
export type PaintPart = PaintRegions['parts'][number];
export type Question = z.infer<typeof questionSchema>;
export type QuestionPicture = z.infer<typeof questionPictureSchema>;
export type Statement = z.infer<typeof statementSchema>;
export type Credit = z.infer<typeof creditSchema>;
export type Badge = z.infer<typeof badgeSchema>;
export type VolcanoType = z.infer<typeof volcanoTypeSchema>;
export type Period = z.infer<typeof periodSchema>;
export type Region = z.infer<typeof regionSchema>;
export type ModelView = 'life' | 'fossil';
