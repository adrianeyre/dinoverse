/**
 * Questions generated from Creature data (PRD Q1), alongside the hand-written bank. Every
 * generator builds options so that exactly one is correct, or returns null when the current
 * roster cannot support the question. `generate.test.ts` checks every generator against the
 * committed data.
 */
import type { Creature, Question } from '../../data/schema';

export type Random = () => number;

/** A small seeded random number generator (mulberry32), so quizzes can be reproduced in tests. */
export function seededRandom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const pick = <T>(items: readonly T[], random: Random): T | undefined =>
  items.length ? items[Math.floor(random() * items.length)] : undefined;

/** The name children see in options: the nickname where there is one ("T. rex"). */
export const shortName = (creature: Pick<Creature, 'name' | 'nickname'>) =>
  creature.nickname ?? creature.name;

/** "Late Jurassic" → "Jurassic". */
export const broadPeriod = (period: string) => period.split(' ').pop() ?? period;

const DIET_WORDS: Record<Creature['diet'], { ate: string; food: string; label: string }> = {
  herbivore: { ate: 'ate plants', food: 'Plants', label: 'Herbivore (plant-eater)' },
  carnivore: { ate: 'ate meat', food: 'Meat', label: 'Carnivore (meat-eater)' },
  omnivore: { ate: 'ate plants and meat', food: 'Plants and meat', label: 'Omnivore (ate both)' },
  piscivore: { ate: 'ate fish', food: 'Fish', label: 'Piscivore (fish-eater)' },
};

const DIET_HINTS: Record<Creature['diet'], string> = {
  herbivore: 'Plant-eaters often had beaks or flat, peg-like teeth for munching leaves.',
  carnivore: 'Meat-eaters had sharp, curved teeth like steak knives.',
  omnivore: 'Omnivores ate a bit of everything.',
  piscivore: 'Fish-eaters often had long, narrow jaws with cone-shaped teeth.',
};

export interface Generator {
  kind: string;
  /** Builds one question from the roster, or null when there is not enough data for it. */
  build: (creatures: Creature[], random: Random) => Question | null;
}

interface OptionsInput {
  correct: Creature;
  distractors: Creature[];
  random: Random;
}

/** Up to two distractors plus the correct Creature, shuffled, as option names. */
function nameOptions({ correct, distractors, random }: OptionsInput) {
  const chosen = shuffle(distractors, random).slice(0, 2);
  if (chosen.length === 0) return null;
  const options = shuffle([correct, ...chosen], random).map(shortName);
  if (new Set(options).size !== options.length) return null;
  return { options, answer: shortName(correct), ids: [correct, ...chosen].map((c) => c.id) };
}

/** "Which of these ate plants?" */
const dietWhich: Generator = {
  kind: 'diet-which',
  build(creatures, random) {
    const diets = [...new Set(creatures.map((creature) => creature.diet))];
    const diet = pick(
      shuffle(diets, random).filter(
        (d) => creatures.some((c) => c.diet !== d) && creatures.some((c) => c.diet === d),
      ),
      random,
    );
    if (!diet) return null;
    const correct = pick(
      creatures.filter((c) => c.diet === diet),
      random,
    )!;
    const built = nameOptions({
      correct,
      distractors: creatures.filter((c) => c.diet !== diet),
      random,
    });
    if (!built) return null;
    const words = DIET_WORDS[diet];
    return {
      id: `gen-diet-which-${diet}`,
      creatures: built.ids,
      easy: { text: `Which of these ${words.ate}?`, options: built.options, answer: built.answer },
      expert: {
        text: `Which of these was a ${diet}?`,
        options: built.options,
        answer: built.answer,
      },
      hint: DIET_HINTS[diet],
    };
  },
};

/** "What did Stegosaurus eat?" */
const dietOf: Generator = {
  kind: 'diet-of',
  build(creatures, random) {
    const creature = pick(creatures, random);
    if (!creature) return null;
    const others = shuffle(
      (Object.keys(DIET_WORDS) as Creature['diet'][]).filter(
        (diet) => diet !== creature.diet && diet !== 'piscivore',
      ),
      random,
    ).slice(0, 2);
    const diets = shuffle([creature.diet, ...others], random);
    const name = shortName(creature);
    return {
      id: `gen-diet-of-${creature.id}`,
      creatures: [creature.id],
      easy: {
        text: `What did ${name} eat?`,
        options: diets.map((diet) => DIET_WORDS[diet].food),
        answer: DIET_WORDS[creature.diet].food,
      },
      expert: {
        text: `What kind of eater was ${creature.name}?`,
        options: diets.map((diet) => DIET_WORDS[diet].label),
        answer: DIET_WORDS[creature.diet].label,
      },
      hint: `Think about ${name}'s teeth or beak.`,
    };
  },
};

/** "Which of these lived in the Jurassic?" */
const periodWhich: Generator = {
  kind: 'period-which',
  build(creatures, random) {
    const periods = shuffle([...new Set(creatures.map((c) => broadPeriod(c.period)))], random);
    const period = periods.find((p) => creatures.some((c) => broadPeriod(c.period) !== p));
    if (!period) return null;
    const correct = pick(
      creatures.filter((c) => broadPeriod(c.period) === period),
      random,
    )!;
    const built = nameOptions({
      correct,
      distractors: creatures.filter((c) => broadPeriod(c.period) !== period),
      random,
    });
    if (!built) return null;
    return {
      id: `gen-period-which-${period.toLowerCase()}`,
      creatures: built.ids,
      easy: {
        text: `Which of these lived in the ${period}?`,
        options: built.options,
        answer: built.answer,
      },
      expert: {
        text: `Which of these lived during the ${period} Period?`,
        options: built.options,
        answer: built.answer,
      },
      hint: `The Triassic came first, then the Jurassic, then the Cretaceous.`,
    };
  },
};

/** "Which of these was the longest?" or "the heaviest?" */
const biggest = (
  kind: string,
  measure: (creature: Creature) => number,
  easy: string,
  expert: string,
  hint: string,
): Generator => ({
  kind,
  build(creatures, random) {
    const chosen: Creature[] = [];
    for (const creature of shuffle(creatures, random)) {
      if (chosen.every((c) => measure(c) !== measure(creature))) chosen.push(creature);
      if (chosen.length === 3) break;
    }
    if (chosen.length < 2) return null;
    const correct = chosen.reduce((a, b) => (measure(b) > measure(a) ? b : a));
    const options = chosen.map(shortName);
    if (new Set(options).size !== options.length) return null;
    const ids = chosen.map((c) => c.id);
    return {
      id: `gen-${kind}-${[...ids].sort().join('-')}`,
      creatures: ids,
      easy: { text: easy, options, answer: shortName(correct) },
      expert: { text: expert, options, answer: shortName(correct) },
      hint,
    };
  },
});

const longest = biggest(
  'longest',
  (c) => c.size.lengthM,
  'Which of these was the longest?',
  'Which of these measured the longest from nose to tail?',
  'Long necks and long tails make a dinosaur very long.',
);

const heaviest = biggest(
  'heaviest',
  (c) => c.size.weightKg,
  'Which of these was the heaviest?',
  'Which of these had the greatest body mass?',
  'The biggest plant-eaters were heavier than several elephants.',
);

/** "Where have fossils of Triceratops been found?" */
const regionOf = (regions: string[]): Generator => ({
  kind: 'region-of',
  build(creatures, random) {
    const creature = pick(creatures, random);
    if (!creature) return null;
    const correct = pick(creature.regions, random)!;
    const wrong = shuffle(
      regions.filter((region) => !creature.regions.includes(region)),
      random,
    ).slice(0, 2);
    if (wrong.length < 2) return null;
    const options = shuffle([correct, ...wrong], random);
    const name = shortName(creature);
    return {
      id: `gen-region-of-${creature.id}`,
      creatures: [creature.id],
      easy: { text: `Where did ${name} live?`, options, answer: correct },
      expert: {
        text: `On which continent have ${creature.name} fossils been found?`,
        options,
        answer: correct,
      },
      hint: `Look at the map on ${name}'s page.`,
    };
  },
});

/** "Which of these was not a dinosaur?" */
const notADinosaur: Generator = {
  kind: 'not-a-dinosaur',
  build(creatures, random) {
    const correct = pick(
      creatures.filter((c) => c.group !== 'dinosaur'),
      random,
    );
    if (!correct) return null;
    const built = nameOptions({
      correct,
      distractors: creatures.filter((c) => c.group === 'dinosaur'),
      random,
    });
    if (!built) return null;
    return {
      id: `gen-not-a-dinosaur-${correct.id}`,
      creatures: built.ids,
      easy: {
        text: 'Which of these was NOT a dinosaur?',
        options: built.options,
        answer: built.answer,
      },
      expert: {
        text: 'Which of these was not a dinosaur, but a close reptile relative?',
        options: built.options,
        answer: built.answer,
      },
      hint: 'Pterosaurs flew and marine reptiles swam. Neither was a dinosaur.',
    };
  },
};

/** "Whose shadow is this?" A Creature's own picture drawn as a black silhouette (Q2). */
const silhouette: Generator = {
  kind: 'silhouette',
  build(creatures, random) {
    const correct = pick(creatures, random);
    if (!correct) return null;
    // Distractors need a different picture, or two options would match the shadow.
    const built = nameOptions({
      correct,
      distractors: creatures.filter((c) => c.image.file !== correct.image.file),
      random,
    });
    if (!built) return null;
    return {
      id: `gen-silhouette-${correct.id}`,
      creatures: built.ids,
      easy: { text: 'Whose shadow is this?', options: built.options, answer: built.answer },
      expert: {
        text: 'Which Creature has this silhouette?',
        options: built.options,
        answer: built.answer,
      },
      hint: 'Look at the shape of the head, the neck and the tail.',
      picture: {
        file: correct.image.file,
        alt: 'A black silhouette of a prehistoric Creature, seen from the side.',
        credit: correct.image.credit,
        silhouette: true,
      },
    };
  },
};

export const generators = (regions: string[]): Generator[] => [
  dietWhich,
  dietOf,
  periodWhich,
  longest,
  heaviest,
  regionOf(regions),
  notADinosaur,
  silhouette,
];
