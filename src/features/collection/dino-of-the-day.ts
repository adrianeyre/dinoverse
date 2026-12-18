/**
 * Dino of the Day (#70, reused by #77): one Creature per calendar day, the same all day on a
 * device and the same for everyone on that local date. Pure, so it is easy to test.
 */
import type { Creature } from '../../data/schema';

/** The local calendar date as YYYY-MM-DD. */
export function localDateKey(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** FNV-1a: a small, stable string hash (unsigned 32-bit). */
export function hashString(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * The Creature featured on the given local date. The roster is sorted by id first, so the pick
 * does not depend on the order Creatures were loaded in. Undefined only for an empty roster.
 */
export function dinoOfTheDay<T extends Pick<Creature, 'id'>>(
  roster: readonly T[],
  date: Date = new Date(),
): T | undefined {
  if (roster.length === 0) return undefined;
  const sorted = [...roster].sort((a, b) => a.id.localeCompare(b.id));
  return sorted[hashString(localDateKey(date)) % sorted.length];
}
