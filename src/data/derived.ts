/**
 * Facts derived from Creature data, so pages and filters never hard-code anything per Creature.
 */
import type { Creature } from './schema';

/** The picture of a Creature used on cards: its rendered thumbnail, or its drawing. */
export const cardImage = (creature: Pick<Creature, 'thumbnail' | 'image'>) =>
  creature.thumbnail ?? creature.image.file;

export type Habitat = 'land' | 'flying' | 'swimming';
export type SizeBand = 'small' | 'medium' | 'large' | 'giant';
export type Era = 'Triassic' | 'Jurassic' | 'Cretaceous';

export const HABITATS: Habitat[] = ['land', 'flying', 'swimming'];
export const SIZE_BANDS: SizeBand[] = ['small', 'medium', 'large', 'giant'];
export const ERAS: Era[] = ['Triassic', 'Jurassic', 'Cretaceous'];

/** Where a Creature lived and moved, from its Group. */
export function habitatOf(creature: Pick<Creature, 'group'>): Habitat {
  if (creature.group === 'pterosaur') return 'flying';
  if (creature.group === 'marine reptile') return 'swimming';
  return 'land';
}

/** Length bands: small under 3 m, medium under 9 m, large under 20 m, giant from 20 m. */
export function sizeBandOf(creature: Pick<Creature, 'size'>): SizeBand {
  const length = creature.size.lengthM;
  if (length < 3) return 'small';
  if (length < 9) return 'medium';
  if (length < 20) return 'large';
  return 'giant';
}

export const SIZE_BAND_LABELS: Record<SizeBand, string> = {
  small: 'Small (under 3 m)',
  medium: 'Medium (3 to 9 m)',
  large: 'Large (9 to 20 m)',
  giant: 'Giant (20 m or more)',
};

export function eraOf(creature: Pick<Creature, 'period'>): Era | undefined {
  return ERAS.find((era) => creature.period.includes(era));
}

/** The kind label shown on cards and pages, so non-dinosaurs are labelled accurately (§9.3). */
export function kindOf(creature: Pick<Creature, 'group'>): { short: string; long: string } {
  switch (creature.group) {
    case 'pterosaur':
      return {
        short: 'Pterosaur',
        long: 'A pterosaur: a flying reptile. It lived alongside dinosaurs but was not a dinosaur.',
      };
    case 'marine reptile':
      return {
        short: 'Marine reptile',
        long: 'A marine reptile: it swam in the sea. It lived alongside dinosaurs but was not a dinosaur.',
      };
    default:
      return { short: 'Dinosaur', long: 'A dinosaur.' };
  }
}

const overlaps = (a: Creature['mya'], b: Creature['mya']) => a.from >= b.to && b.from >= a.to;

/** "Meet its neighbours": Creatures whose time and region both overlap with this one (§8.2). */
export function neighboursOf(creature: Creature, all: Creature[]): Creature[] {
  return all.filter(
    (other) =>
      other.id !== creature.id &&
      overlaps(other.mya, creature.mya) &&
      other.regions.some((region) => creature.regions.includes(region)),
  );
}

/** Tags that say nothing about what a Creature is like, so they never make two "similar". */
const GENERIC_TAGS = new Set(['popular', 'hero']);

/** "Similar to…" (F7): Creatures sharing meaningful tags, then the same Group and diet. */
export function similarTo(creature: Creature, all: Creature[], limit = 4): Creature[] {
  const tags = new Set(creature.tags.filter((tag) => !GENERIC_TAGS.has(tag)));
  return all
    .filter((other) => other.id !== creature.id)
    .map((other) => {
      const shared = other.tags.filter((tag) => tags.has(tag)).length;
      const sameKind = other.group === creature.group && other.diet === creature.diet ? 0.5 : 0;
      return { other, score: shared + sameKind };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score || a.other.name.localeCompare(b.other.name))
    .slice(0, limit)
    .map(({ other }) => other);
}

/** Sections of the "About the science" page that Honesty labels can point at (P5, #100). */
export const SCIENCE_TOPICS = ['how', 'colour', 'sound', 'feathers', 'posture'] as const;
export type ScienceTopic = (typeof SCIENCE_TOPICS)[number];

export interface HonestyLabel {
  topic: string;
  /** The part of the "About the science" page that explains this label (P5). */
  scienceTopic: ScienceTopic;
  /** The short label itself, for example "Scientists think…". */
  tag: string;
  text: string;
}

const CONFIDENCE_TAG = {
  likely: 'Scientists think…',
  speculative: 'Scientists think…',
  unknown: 'Nobody knows',
} as const;

/** Honesty labels for uncertain details, from the `confidence` fields (§4, §9.3). */
export function honestyLabels(
  creature: Pick<Creature, 'confidence'> & Partial<Pick<Creature, 'tags'>>,
): HonestyLabel[] {
  const labels: HonestyLabel[] = [];
  const { colour, sound, posture } = creature.confidence;
  const tags = creature.tags ?? [];
  if (colour !== 'known') {
    labels.push({
      topic: 'Colour',
      scienceTopic: 'colour',
      tag: CONFIDENCE_TAG[colour],
      text:
        colour === 'unknown'
          ? 'Colour is rarely kept in fossils, so the colours you see here are an artist’s best guess.'
          : `it ${colour === 'likely' ? 'probably' : 'might have'} looked like this, but they can’t be completely sure.`,
    });
  }
  if (sound !== 'known') {
    labels.push({
      topic: 'Sound',
      scienceTopic: 'sound',
      tag: CONFIDENCE_TAG[sound],
      text:
        sound === 'unknown'
          ? 'Nobody has ever heard one, so we don’t know what it sounded like. Film roars are made up.'
          : `it ${sound === 'likely' ? 'probably' : 'may have'} made deep rumbling or hissing sounds, but nobody has ever heard one. Film roars are made up.`,
    });
  }
  if (posture && posture !== 'known') {
    labels.push({
      topic: 'Posture',
      scienceTopic: 'posture',
      tag: CONFIDENCE_TAG[posture],
      text:
        posture === 'unknown'
          ? 'Nobody knows for sure how it stood and moved, so our model shows one idea.'
          : `it ${posture === 'likely' ? 'probably' : 'may have'} stood and moved like this, but they still disagree, so our model shows one current idea.`,
    });
  }
  // Theropods are the meat-eating Dinosaurs whose relatives include birds, so feathers are a
  // real question for every one of them (§9.3).
  if (tags.includes('theropod')) {
    labels.push(
      tags.includes('feathered')
        ? {
            topic: 'Feathers',
            scienceTopic: 'feathers',
            tag: 'Scientists know…',
            text: 'it had feathers, because its fossil arm bones have little bumps where big feathers were fixed. How fluffy it looked and what colour the feathers were is a guess.',
          }
        : {
            topic: 'Feathers',
            scienceTopic: 'feathers',
            tag: 'Scientists think…',
            text: 'some of its relatives had feathers, but no feathers have been found with its own fossils, so our model shows it with scaly skin. It may have had some fluffy feathers too.',
          },
    );
  }
  labels.push({
    topic: 'Speed',
    scienceTopic: 'how',
    tag: 'Scientists think…',
    text: 'its top speed was about this fast. They work it out from its leg bones and from footprints, so it is an estimate.',
  });
  return labels;
}
