import { useId } from 'react';
import {
  Beef,
  Building2,
  Bus,
  Car,
  Check,
  Info,
  LayoutGrid,
  Plus,
  Rabbit,
  Search,
  Star,
  type LucideIcon,
} from 'lucide-react';
import { assetUrl } from '../../data';
import { cardImage, SIZE_BANDS, type SizeBand } from '../../data/derived';
import type { Creature } from '../../data/schema';
import {
  MAX_LINEUP,
  metres,
  pickerResults,
  presetsFor,
  resultsMessage,
  sameLineup,
  softBreaks,
  type PresetId,
} from './lineup';
import styles from './Lineup.module.css';

/** Lucide, decorative, at the chip size (DESIGN.md, Icons). */
const ICON = { size: 20, strokeWidth: 2.25, 'aria-hidden': 'true', focusable: 'false' } as const;

const PRESET_ICONS: Record<PresetId, LucideIcon> = {
  famous: Star,
  giants: Building2,
  tiny: Rabbit,
  'meat-eaters': Beef,
};

/** The same pictures as the Browse page's "How big" filter, with short words for small screens. */
const SIZE_OPTIONS: { value: SizeBand | 'all'; label: string; icon: LucideIcon }[] = [
  { value: 'all', label: 'All', icon: LayoutGrid },
  ...SIZE_BANDS.map((value) => ({
    value,
    label: { small: 'Small', medium: 'Medium', large: 'Large', giant: 'Giant' }[value],
    icon: { small: Rabbit, medium: Car, large: Bus, giant: Building2 }[value],
  })),
];

/**
 * One-tap lineups worked out from the data. Each replaces the lineup; the one that matches it now
 * shows as pressed.
 */
export function QuickLineups({
  all,
  chosen,
  onPreset,
}: {
  all: Creature[];
  chosen: string[];
  onPreset: (ids: string[]) => void;
}) {
  const id = useId();
  const presets = presetsFor(all);
  if (presets.length === 0) return null;
  return (
    <div className={styles.pickerGroup} role="group" aria-labelledby={`${id}-quick`}>
      <span id={`${id}-quick`} className={styles.groupLabel}>
        Quick lineups
      </span>
      <div className={styles.chipRow}>
        {presets.map((preset) => {
          const Icon = PRESET_ICONS[preset.id];
          const current = sameLineup(preset.ids, chosen);
          return (
            <button
              key={preset.id}
              type="button"
              className={`${styles.chip} ${current ? '' : 'secondary'}`}
              aria-pressed={current}
              onClick={() => onPreset(preset.ids)}
            >
              <Icon {...ICON} />
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface PickerFilters {
  query: string;
  size: SizeBand | 'all';
}

/**
 * Finding Creatures to add: quick lineups, a search, a size filter and a grid of picture tiles.
 * Each tile is a toggle (`aria-pressed`) with a tick or a plus, so "in the lineup" is never shown
 * by colour alone.
 */
export function CreaturePicker({
  all,
  chosen,
  filters,
  onFilters,
  onToggle,
  bounded,
}: {
  all: Creature[];
  chosen: string[];
  filters: PickerFilters;
  onFilters: (next: PickerFilters) => void;
  onToggle: (id: string) => void;
  /** Inline on a wide screen: the tiles scroll in their own box, so the page stays short. */
  bounded: boolean;
}) {
  const id = useId();
  const results = pickerResults(all, filters.query, filters.size);
  const filtered = filters.query.trim() !== '' || filters.size !== 'all';
  const full = chosen.length >= MAX_LINEUP;

  return (
    <div className={styles.picker}>
      <form
        className={styles.pickerGroup}
        role="search"
        aria-label="Find Creatures"
        onSubmit={(event) => event.preventDefault()}
      >
        <label htmlFor={`${id}-search`} className={styles.groupLabel}>
          Search by name
        </label>
        <span className={styles.searchField}>
          <Search {...ICON} className={styles.searchIcon} />
          <input
            id={`${id}-search`}
            type="search"
            className={styles.searchInput}
            placeholder="Try “raptor”"
            autoComplete="off"
            value={filters.query}
            onChange={(event) => onFilters({ ...filters, query: event.target.value })}
          />
        </span>
      </form>

      <div className={styles.pickerGroup} role="group" aria-labelledby={`${id}-size`}>
        <span id={`${id}-size`} className={styles.groupLabel}>
          How big
        </span>
        <div className={styles.chipRow}>
          {SIZE_OPTIONS.map(({ value, label, icon: Icon }) => {
            const on = filters.size === value;
            return (
              <button
                key={value}
                type="button"
                className={`${styles.chip} ${on ? '' : 'secondary'}`}
                aria-pressed={on}
                onClick={() => onFilters({ ...filters, size: value })}
              >
                <Icon {...ICON} />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.results}>
        <div className={styles.resultsBar}>
          <p role="status" aria-live="polite" className={styles.resultsCount}>
            {resultsMessage(results.length, all.length, filtered)}
          </p>
          {filtered && (
            <button
              type="button"
              className={`secondary ${styles.chip}`}
              onClick={() => onFilters({ query: '', size: 'all' })}
            >
              Show all
            </button>
          )}
        </div>

        <div role="status" aria-live="polite" className={styles.fullNote}>
          {full && (
            <p>
              <Info {...ICON} />
              <span>
                Your lineup is full! {MAX_LINEUP} Creatures is as many as fit on the stage. Remove
                one to add another.
              </span>
            </p>
          )}
        </div>
      </div>

      {results.length > 0 ? (
        <ul
          className={`${styles.tiles} ${bounded ? styles.bounded : ''}`}
          aria-label="Creatures to add"
        >
          {results.map((creature) => {
            const name = creature.nickname ?? creature.name;
            const on = chosen.includes(creature.id);
            const blocked = full && !on;
            return (
              <li key={creature.id}>
                <button
                  type="button"
                  className={styles.tile}
                  aria-pressed={on}
                  aria-disabled={blocked || undefined}
                  onClick={() => {
                    if (!blocked) onToggle(creature.id);
                  }}
                >
                  <img
                    src={assetUrl(cardImage(creature))}
                    alt=""
                    className={styles.thumb}
                    loading="lazy"
                    width={480}
                    height={270}
                  />
                  <span className={styles.badge} aria-hidden="true">
                    {on ? (
                      <Check size={18} strokeWidth={2.25} />
                    ) : (
                      <Plus size={18} strokeWidth={2.25} />
                    )}
                  </span>
                  <span className={styles.tileText}>
                    <span className={styles.tileName}>
                      {/* The soft hyphen is only for the eye, so the spoken name stays whole. */}
                      <span aria-hidden="true">{softBreaks(name)}</span>
                      <span className="visually-hidden">{name}</span>
                    </span>
                    <span className={styles.tileMeta}>{metres(creature.size.lengthM)} long</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={styles.noResults}>
          <p>No Creatures match that. Try another name or size.</p>
        </div>
      )}
    </div>
  );
}
