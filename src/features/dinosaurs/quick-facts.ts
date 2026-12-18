import type { Creature } from '../../data/schema';

const numberFormat = new Intl.NumberFormat('en-GB');

const DIET_WORDS: Record<Creature['diet'], string> = {
  carnivore: 'Carnivore (meat-eater)',
  herbivore: 'Herbivore (plant-eater)',
  omnivore: 'Omnivore (ate plants and meat)',
  piscivore: 'Piscivore (fish-eater)',
};

/** Quick-fact cards (§8.2): label, value, and the sentence read aloud. */
export function quickFactsFor(creature: Creature): { label: string; value: string }[] {
  return [
    { label: 'Diet', value: DIET_WORDS[creature.diet] },
    {
      label: 'Period',
      value: `${creature.period}, ${creature.mya.from} to ${creature.mya.to} million years ago`,
    },
    { label: 'Length', value: `${creature.size.lengthM} m` },
    { label: 'Height', value: `${creature.size.heightM} m` },
    { label: 'Weight', value: `${numberFormat.format(creature.size.weightKg)} kg` },
    { label: 'Speed (estimated)', value: `About ${creature.stats.speedKph} km/h` },
    { label: 'Where it lived', value: creature.regions.join(', ') },
  ];
}
