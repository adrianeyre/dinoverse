/**
 * Data for the Printables page (PRD C4, C5): which Creatures have a colouring page, and the
 * stats and fact a fact card shows at each Level. Everything comes from Creature data, so new
 * Creatures get a fact card without any extra work.
 */
import { credits } from '../../data';
import type { Creature } from '../../data/schema';
import type { Level } from '../../lib/storage/state';
import { quickFactsFor } from '../dinosaurs/quick-facts';

/** The Credit that lists every colouring page made by `npm run colouring`. */
export const COLOURING_CREDIT_ID = 'dinoverse-colouring-pages';

/** Trading cards per sheet: 3 × 3 cards of 63 × 88 mm fit A4 and US Letter. */
export const CARDS_PER_SHEET = 9;

/** The longest fact (in characters) that fits comfortably on a trading card. */
export const CARD_FACT_MAX = 130;

const colouringFiles = new Set(credits.find((c) => c.id === COLOURING_CREDIT_ID)?.files ?? []);

/** The colouring page for a Creature (relative to public/), or null if it has none yet. */
export function colouringPageFor(creature: Pick<Creature, 'id'>): string | null {
  const file = `images/colouring/${creature.id}.svg`;
  return colouringFiles.has(file) ? file : null;
}

const DIET: Record<Level, Record<Creature['diet'], string>> = {
  easy: {
    carnivore: 'Meat',
    herbivore: 'Plants',
    omnivore: 'Plants and meat',
    piscivore: 'Fish',
  },
  expert: {
    carnivore: 'Carnivore',
    herbivore: 'Herbivore',
    omnivore: 'Omnivore',
    piscivore: 'Piscivore',
  },
};

const LABELS: Record<
  Level,
  { length: string; weight: string; diet: string; period: string; speed: string }
> = {
  easy: { length: 'Long', weight: 'Heavy', diet: 'Ate', period: 'Lived', speed: 'Speed' },
  expert: {
    length: 'Length',
    weight: 'Weight',
    diet: 'Diet',
    period: 'Period',
    speed: 'Top speed',
  },
};

/** The five key stats on a fact card, worded for the Level. */
export function cardStatsFor(creature: Creature, level: Level): { label: string; value: string }[] {
  const quick = new Map(quickFactsFor(creature).map(({ label, value }) => [label, value]));
  const labels = LABELS[level];
  const speed = quick.get('Speed (estimated)') ?? `About ${creature.stats.speedKph} km/h`;
  return [
    { label: labels.length, value: quick.get('Length') ?? `${creature.size.lengthM} m` },
    { label: labels.weight, value: quick.get('Weight') ?? `${creature.size.weightKg} kg` },
    { label: labels.diet, value: DIET[level][creature.diet] },
    {
      label: labels.period,
      value:
        level === 'expert'
          ? `${creature.period}, ${creature.mya.from}–${creature.mya.to} Mya`
          : creature.period,
    },
    { label: labels.speed, value: level === 'easy' ? speed.replace(/^About /, '') : speed },
  ];
}

/** One fact for a card at this Level: the first that fits, or else the shortest. */
export function cardFactFor(creature: Pick<Creature, 'facts'>, level: Level): string {
  const facts = creature.facts[level];
  return (
    facts.find((fact) => fact.length <= CARD_FACT_MAX) ??
    [...facts].sort((a, b) => a.length - b.length)[0] ??
    ''
  );
}

/** Splits a list into groups of `size`, for one printed sheet each. */
export function chunk<T>(items: T[], size: number): T[][] {
  const groups: T[][] = [];
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
  return groups;
}
