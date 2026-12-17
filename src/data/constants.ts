/**
 * Plain content constants, kept apart from schema.ts so the app can use them without pulling
 * the schema library (zod) into the main bundle.
 */
export const GROUPS = ['dinosaur', 'pterosaur', 'marine reptile'] as const;
export const DIETS = ['carnivore', 'herbivore', 'omnivore', 'piscivore'] as const;
export const CONFIDENCE = ['known', 'likely', 'speculative', 'unknown'] as const;
/** The photographic habitats a Creature can be shown in, in the 3D viewer (see habitats.ts). */
export const HABITATS = ['desert', 'scrubland', 'forest', 'wetland', 'lakeside', 'coast'] as const;
