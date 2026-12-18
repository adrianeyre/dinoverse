/** Friendly starting names for a Volcano, until the child types their own (V-M4). */
export const VOLCANO_NAME_IDEAS = [
  'Mount Rumble',
  'Big Bubbler',
  'Old Smoky',
  'Fire Peak',
  'Mount Kaboom',
  'Sizzle Hill',
  'Mount Glow',
  'Lava Lump',
  'Grumbly Top',
  'Mount Sparks',
] as const;

/** A name idea picked from the Volcano's seed, so it stays the same until asked for another. */
export const volcanoNameIdea = (seed: number, offset = 0) =>
  VOLCANO_NAME_IDEAS[(seed + offset) % VOLCANO_NAME_IDEAS.length]!;
