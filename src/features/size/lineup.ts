/**
 * The Size lineup's choices (S2): which Creatures are in it, the quick lineups and the picker's
 * filters. Pure, so the rules are easy to test, and computed from the data so a new Creature needs
 * no code change.
 */
import type { Creature } from '../../data/schema';
import { sizeBandOf, type SizeBand } from '../../data/derived';
import { matchesQuery } from '../dinosaurs/filters';

/**
 * The most Creatures in one lineup. With more, the 3D stage zooms so far out that the small ones
 * are a few pixels tall and the names overlap, and phones drop frames.
 */
export const MAX_LINEUP = 8;

/** How many Creatures a quick lineup puts on the stage. */
const PRESET_SIZE = 5;

type Pickable = Creature;

/** `count` Creatures spread evenly from shortest to longest, so a lineup shows a real range. */
export function spreadBySize<T extends Pick<Creature, 'size' | 'name'>>(list: T[], count: number) {
  const sorted = [...list].sort(
    (a, b) => a.size.lengthM - b.size.lengthM || a.name.localeCompare(b.name),
  );
  if (sorted.length <= count) return sorted;
  if (count <= 0) return [];
  if (count === 1) return sorted.slice(-1);
  return Array.from(
    { length: count },
    (_, i) => sorted[Math.round((i * (sorted.length - 1)) / (count - 1))],
  ).filter((creature): creature is T => creature !== undefined);
}

const byLength = <T extends Pick<Creature, 'size' | 'name'>>(list: T[]) =>
  [...list].sort((a, b) => a.size.lengthM - b.size.lengthM || a.name.localeCompare(b.name));

const famous = <T extends Pickable>(list: T[]) => list.filter((c) => c.tags.includes('hero'));
const popular = <T extends Pickable>(list: T[]) => list.filter((c) => c.tags.includes('popular'));

export type PresetId = 'famous' | 'giants' | 'tiny' | 'meat-eaters';

export interface Preset {
  id: PresetId;
  label: string;
  ids: string[];
}

/** One-tap lineups, worked out from tags, diets and sizes rather than a list of ids. */
export function presetsFor(all: Pickable[]): Preset[] {
  const presets: Preset[] = [
    { id: 'famous', label: 'Famous faces', ids: spreadBySize(famous(all), PRESET_SIZE) },
    { id: 'giants', label: 'Biggest giants', ids: byLength(all).slice(-PRESET_SIZE) },
    { id: 'tiny', label: 'Tiny and mighty', ids: byLength(all).slice(0, PRESET_SIZE) },
    {
      id: 'meat-eaters',
      label: 'Meat-eaters',
      ids: spreadBySize(
        popular(all).filter((c) => c.diet === 'carnivore'),
        PRESET_SIZE,
      ),
    },
  ].map((preset) => ({ ...preset, ids: preset.ids.map((c) => c.id) }) as Preset);
  return presets.filter((preset) => preset.ids.length > 0);
}

/** The lineup on a first visit: four famous Creatures from small to huge, or the first four. */
export function defaultLineup(all: Pickable[]): string[] {
  const picks = spreadBySize(famous(all), 4);
  return (picks.length > 0 ? picks : all.slice(0, 4)).map((c) => c.id);
}

/**
 * The chosen ids from `?with=a,b`. Unknown ids and repeats are dropped and the list stops at
 * MAX_LINEUP. No `with` at all means a first visit (the default lineup); `with=` means "none".
 */
export function lineupFromParams(params: URLSearchParams, all: Pickable[]): string[] {
  const raw = params.get('with');
  if (raw === null) return defaultLineup(all);
  const known = new Set(all.map((c) => c.id));
  const ids = [...new Set(raw.split(',').filter((id) => known.has(id)))];
  return ids.slice(0, MAX_LINEUP);
}

/** True when two lineups hold the same Creatures, in any order. */
export const sameLineup = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

/** The picker's search and size filter. */
export function pickerResults<T extends Pickable>(
  all: T[],
  query: string,
  size: SizeBand | 'all',
): T[] {
  return all.filter(
    (creature) =>
      matchesQuery(creature, query) && (size === 'all' || sizeBandOf(creature) === size),
  );
}

/** "12 Creatures found", for the picker's live region. */
export function resultsMessage(count: number, total: number, filtered: boolean): string {
  if (!filtered) return `All ${total} Creatures`;
  if (count === 0) return 'No Creatures found';
  return `${count} ${count === 1 ? 'Creature' : 'Creatures'} found`;
}

/** A length for a label: "12.3 m". */
export const metres = (value: number) => `${value} m`;

/** Word endings a long name can break before, so "Carcharodontosaurus" wraps as "Carcharodonto-saurus". */
const ENDINGS =
  /(saurus|raptor|ceratops|tops|docus|mimus|titan|pteryx|nychus|cheirus|spondylus|gnathus)$/;

/** Adds a soft hyphen before a long name's ending, so a narrow card breaks it at a sensible place. */
export function softBreaks(name: string): string {
  if (name.length <= 9) return name;
  return name.replace(ENDINGS, (ending, _match, offset: number) =>
    offset >= 4 ? `\u00AD${ending}` : ending,
  );
}
