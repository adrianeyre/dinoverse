/**
 * Diet Sorting rules (PRD §8.6 G4). The answer always comes from each Creature's `diet` field,
 * so new Creatures sort themselves without any change here.
 */
import type { Creature } from '../../../data/schema';
import type { Level } from '../../../lib/storage/state';
import { shuffle, type Random } from '../../quiz/generate';

export type BinId = 'plants' | 'meat' | 'both';
export type Diet = Creature['diet'];

export interface Bin {
  id: BinId;
  /** Short name on the basket. */
  label: string;
  /** The scientific word, shown at Expert Level. */
  term: string;
  /** Example teeth drawn on the basket as a clue. */
  teeth: TeethKind;
}

export const BINS: Bin[] = [
  { id: 'plants', label: 'Plant-eater', term: 'herbivore', teeth: 'leaf' },
  { id: 'meat', label: 'Meat-eater', term: 'carnivore', teeth: 'blade' },
  { id: 'both', label: 'Eats both', term: 'omnivore', teeth: 'mixed' },
];

export const getBin = (id: BinId) => BINS.find((bin) => bin.id === id)!;

/** Which basket a diet belongs in. Fish is meat too, so fish-eaters go with the meat-eaters. */
export function binFor(diet: Diet): BinId {
  switch (diet) {
    case 'herbivore':
      return 'plants';
    case 'carnivore':
    case 'piscivore':
      return 'meat';
    case 'omnivore':
      return 'both';
  }
}

export type TeethKind = 'blade' | 'cone' | 'beak' | 'leaf' | 'peg' | 'grinder' | 'mixed';

/**
 * Most Creatures show the usual teeth for their diet. A few had different teeth, so they are
 * listed here by id: Pteranodon had no teeth at all, sauropods had pegs and duck-bills and
 * horned dinosaurs had packed grinding or slicing teeth (see docs/content-log.md).
 */
const TEETH_BY_CREATURE: Record<string, TeethKind> = {
  pteranodon: 'beak',
  brachiosaurus: 'peg',
  diplodocus: 'peg',
  parasaurolophus: 'grinder',
  triceratops: 'grinder',
};

const TEETH_BY_DIET: Record<Diet, TeethKind> = {
  carnivore: 'blade',
  piscivore: 'cone',
  herbivore: 'leaf',
  omnivore: 'mixed',
};

export function teethOf(creature: Pick<Creature, 'id' | 'diet'>): TeethKind {
  return TEETH_BY_CREATURE[creature.id] ?? TEETH_BY_DIET[creature.diet];
}

interface TeethInfo {
  file: string;
  /** Describes the picture without naming the Creature. */
  alt: string;
  /** What the teeth tell us, as a clue. */
  clue: { easy: string; expert: string };
}

export const TEETH: Record<TeethKind, TeethInfo> = {
  blade: {
    file: 'images/games/teeth/blade.svg',
    alt: 'Big, sharp, curved teeth with jagged edges like a saw',
    clue: {
      easy: 'Sharp, jagged teeth are for cutting meat.',
      expert:
        'Curved, blade-like teeth with serrated (saw-like) edges slice through meat, like a steak knife.',
    },
  },
  cone: {
    file: 'images/games/teeth/cone.svg',
    alt: 'Long, pointed, cone-shaped teeth in a long, narrow jaw',
    clue: {
      easy: 'Pointy cone teeth are for catching slippery fish.',
      expert:
        'Straight, cone-shaped teeth grip slippery fish, like a crocodile’s. Fish is meat too!',
    },
  },
  beak: {
    file: 'images/games/teeth/beak.svg',
    alt: 'A long, pointed beak with no teeth at all, and a small fish',
    clue: {
      easy: 'No teeth! A long, pointy beak for scooping up fish.',
      expert:
        'No teeth at all: a long, pointed beak for snatching fish, like a seabird’s. Fish is meat too!',
    },
  },
  leaf: {
    file: 'images/games/teeth/leaf.svg',
    alt: 'Small teeth shaped like leaves, with little bumps along the edges',
    clue: {
      easy: 'Little leaf-shaped teeth are for nibbling plants.',
      expert:
        'Small, leaf-shaped teeth with knobbly edges shred soft plants. They are no good for meat.',
    },
  },
  peg: {
    file: 'images/games/teeth/peg.svg',
    alt: 'A row of thin, straight teeth like pencils, lined up like a comb',
    clue: {
      easy: 'Thin peg teeth are for stripping leaves off branches.',
      expert:
        'Thin, peg-like teeth at the front of the jaw rake leaves off branches like a comb. The leaves were swallowed without chewing.',
    },
  },
  grinder: {
    file: 'images/games/teeth/grinder.svg',
    alt: 'Hundreds of small teeth packed tightly together into a flat, bumpy pad',
    clue: {
      easy: 'Lots of flat teeth packed together are for grinding plants.',
      expert:
        'Hundreds of teeth packed into a "dental battery" ground or sliced tough plants. New teeth replaced worn ones.',
    },
  },
  mixed: {
    file: 'images/games/teeth/mixed.svg',
    alt: 'Some pointed teeth at the front and some flat, bumpy teeth at the back',
    clue: {
      easy: 'Pointy teeth and flat teeth: good for meat and plants.',
      expert:
        'A mix of pointed teeth for meat and flat, bumpy teeth for crushing plants, like yours!',
    },
  },
};

/** The clue for a Creature at a Level. */
export const teethClue = (creature: Pick<Creature, 'id' | 'diet'>, level: Level) =>
  TEETH[teethOf(creature)].clue[level];

const shortName = (creature: Pick<Creature, 'name' | 'nickname'>) =>
  creature.nickname ?? creature.name;

/** A kind sentence after a Creature lands in the right basket. */
export function sortedMessage(creature: Creature, level: Level): string {
  const name = shortName(creature);
  if (creature.diet === 'piscivore') {
    return level === 'easy'
      ? `Yes! ${name} ate fish. Fish is meat too, so it is a meat-eater.`
      : `Yes! ${name} was a piscivore, a fish-eater. Fish is meat too, so it goes with the meat-eaters (carnivores).`;
  }
  if (creature.diet === 'omnivore') {
    return level === 'easy'
      ? `Yes! ${name} ate both plants and meat.`
      : `Yes! ${name} was an omnivore: it ate both plants and meat.`;
  }
  const bin = getBin(binFor(creature.diet));
  return level === 'easy'
    ? `Yes! ${name} was a ${bin.label.toLowerCase()}.`
    : `Yes! ${name} was a ${bin.term}: a ${bin.label.toLowerCase()}.`;
}

/** A gentle hint after a Creature is dropped in a basket it does not belong in. */
export function hintMessage(creature: Creature, level: Level): string {
  return `Hmm, not that basket. Look at the teeth: ${teethClue(creature, level)} Have another go!`;
}

export const CARD_COUNT: Record<Level, number> = { easy: 4, expert: 12 };

/**
 * The cards for one game, dealt from every Creature: Expert sorts 12 (all 200 would be far too many
 * for one game) and Easy sorts about four. Both get at least one
 * from every basket that has any Creature, so there is always something to sort into each.
 */
export function dealCards(all: Creature[], level: Level, random: Random): Creature[] {
  const count = CARD_COUNT[level];
  if (all.length <= count) return shuffle(all, random);
  const picked: Creature[] = [];
  for (const bin of BINS) {
    const inBin = shuffle(
      all.filter((creature) => binFor(creature.diet) === bin.id),
      random,
    );
    if (inBin[0] && picked.length < count) picked.push(inBin[0]);
  }
  const rest = shuffle(
    all.filter((creature) => !picked.includes(creature)),
    random,
  );
  return shuffle([...picked, ...rest.slice(0, count - picked.length)], random);
}
