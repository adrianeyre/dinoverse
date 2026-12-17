import { describe, expect, it } from 'vitest';
import { creatures, regions } from '../../data';
import type { Creature, Question } from '../../data/schema';
import { makeCreature } from '../../test/fixtures';
import { broadPeriod, generators, seededRandom, shortName } from './generate';

const regionNames = regions.map((region) => region.name);
const SEEDS = 300;

/** A varied made-up roster, so every generator is exercised whatever the real roster holds. */
const withImage = (creature: Creature): Creature => ({
  ...creature,
  image: { ...creature.image, file: `images/creatures/${creature.id}.svg` },
});

const roster: Creature[] = [
  makeCreature({ id: 'a-rex', name: 'Arexus', diet: 'carnivore', period: 'Late Cretaceous' }),
  makeCreature({
    id: 'b-saur',
    name: 'Bsaurus',
    diet: 'herbivore',
    period: 'Late Jurassic',
    regions: ['Africa'],
    size: { lengthM: 25, heightM: 12, weightKg: 40000 },
  }),
  makeCreature({
    id: 'c-don',
    name: 'Cdon',
    diet: 'herbivore',
    period: 'Early Cretaceous',
    regions: ['Europe', 'Asia'],
    size: { lengthM: 9, heightM: 3, weightKg: 4000 },
  }),
  makeCreature({
    id: 'd-ptero',
    name: 'Dpterus',
    group: 'pterosaur',
    diet: 'piscivore',
    period: 'Late Cretaceous',
    size: { lengthM: 1.8, heightM: 1.8, weightKg: 25 },
  }),
  makeCreature({
    id: 'e-mimus',
    name: 'Emimus',
    diet: 'omnivore',
    period: 'Late Triassic',
    regions: ['South America'],
    size: { lengthM: 3, heightM: 1, weightKg: 30 },
  }),
  // Shares Arexus's picture, so it must never be a silhouette distractor for it.
  makeCreature({
    id: 'f-twin',
    name: 'Ftwin',
    image: { file: 'images/creatures/a-rex.svg', alt: 'x', credit: 'x' },
  }),
].map((creature) => (creature.id === 'f-twin' ? creature : withImage(creature)));

const DIET_FOOD: Record<Creature['diet'], string> = {
  herbivore: 'Plants',
  carnivore: 'Meat',
  omnivore: 'Plants and meat',
  piscivore: 'Fish',
};

/**
 * Independent check of how many options are correct, worked out from the Creature data
 * (not from the generator's own answer).
 */
function correctOptions(question: Question, list: Creature[]): string[] {
  const { options } = question.easy;
  const byName = (option: string) => list.find((c) => shortName(c) === option)!;
  const subject = list.find((c) => c.id === question.creatures[0])!;
  const kind = question.id.replace(/^gen-/, '');
  if (kind.startsWith('diet-which-')) {
    const diet = kind.replace('diet-which-', '');
    return options.filter((o) => byName(o).diet === diet);
  }
  if (kind.startsWith('diet-of-')) {
    return options.filter((o) => o === DIET_FOOD[subject.diet]);
  }
  if (kind.startsWith('period-which-')) {
    const period = kind.replace('period-which-', '');
    return options.filter((o) => broadPeriod(byName(o).period).toLowerCase() === period);
  }
  if (kind.startsWith('longest-') || kind.startsWith('heaviest-')) {
    const measure = (c: Creature) =>
      kind.startsWith('longest') ? c.size.lengthM : c.size.weightKg;
    const max = Math.max(...options.map((o) => measure(byName(o))));
    return options.filter((o) => measure(byName(o)) === max);
  }
  if (kind.startsWith('region-of-')) {
    return options.filter((o) => subject.regions.includes(o));
  }
  if (kind.startsWith('not-a-dinosaur-')) {
    return options.filter((o) => byName(o).group !== 'dinosaur');
  }
  if (kind.startsWith('silhouette-')) {
    return options.filter((o) => byName(o).image.file === question.picture?.file);
  }
  throw new Error(`No check for generated question ${question.id}`);
}

describe.each([
  ['the current Creature data', creatures],
  ['a varied test roster', roster],
])('question generators on %s (Q1)', (_label, list) => {
  it.each(generators(regionNames).map((g) => [g.kind, g] as const))(
    '%s always has exactly one correct option',
    (_kind, generator) => {
      let built = 0;
      for (let seed = 0; seed < SEEDS; seed++) {
        const question = generator.build(list, seededRandom(seed));
        if (!question) continue;
        built++;
        for (const level of ['easy', 'expert'] as const) {
          const variant = question[level];
          expect(new Set(variant.options).size).toBe(variant.options.length);
          expect(variant.options.length).toBeGreaterThanOrEqual(2);
          expect(variant.options).toContain(variant.answer);
          expect(variant.text.trim()).not.toBe('');
        }
        expect(question.hint.trim()).not.toBe('');
        const correct = correctOptions(question, list);
        expect(correct).toEqual([question.easy.answer]);
        expect(question.expert.options.indexOf(question.expert.answer)).toBe(
          question.easy.options.indexOf(question.easy.answer),
        );
      }
      // Every generator works on the varied roster; on the real roster each one must work as
      // soon as there is more than one Creature.
      // ("Not a dinosaur" also needs a pterosaur or marine reptile in the roster.)
      const possible =
        list.length > 1 &&
        (generator.kind !== 'not-a-dinosaur' || list.some((c) => c.group !== 'dinosaur'));
      if (list === roster || possible) expect(built).toBeGreaterThan(0);
    },
  );
});

describe('question generators', () => {
  it('asks things like "Which of these ate plants?" and "Which lived in the Jurassic?"', () => {
    const texts = new Set<string>();
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const generator of generators(regionNames)) {
        const question = generator.build(roster, seededRandom(seed));
        if (question) texts.add(question.easy.text);
      }
    }
    expect(texts).toContain('Which of these ate plants?');
    expect(texts).toContain('Which of these lived in the Jurassic?');
  });

  it('describes a silhouette picture without giving the answer away', () => {
    const silhouette = generators(regionNames).find((g) => g.kind === 'silhouette')!;
    const question = silhouette.build(roster, seededRandom(1))!;
    expect(question.picture).toMatchObject({ silhouette: true });
    for (const creature of roster) {
      expect(question.picture!.alt).not.toContain(shortName(creature));
    }
  });

  it('returns null rather than a question with no wrong options', () => {
    const one = [roster[0]!];
    for (const kind of ['diet-which', 'period-which', 'not-a-dinosaur', 'silhouette']) {
      const generator = generators(regionNames).find((g) => g.kind === kind)!;
      expect(generator.build(one, seededRandom(1))).toBeNull();
    }
  });
});
