import { useId } from 'react';
import {
  Beef,
  Building2,
  Bus,
  Car,
  Feather,
  Fish,
  Flower2,
  Footprints,
  Heart,
  Leaf,
  Mountain,
  Rabbit,
  Search,
  TreePalm,
  Utensils,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { useSearchParams } from 'react-router';
import { creatures } from '../../data';
import { ERAS, HABITATS, SIZE_BANDS, SIZE_BAND_LABELS } from '../../data/derived';
import { DIETS } from '../../data/constants';
import { CreatureGrid } from '../../components/CreatureGrid';
import { useSavedState } from '../../lib/storage/store';
import {
  emptyFilters,
  filterCreatures,
  filtersFromParams,
  filtersToParams,
  hasActiveFilters,
  type BrowseFilters,
} from './filters';
import styles from './BrowsePage.module.css';

const DIET_OPTIONS = DIETS.map((value) => ({
  value,
  icon: { carnivore: Beef, herbivore: Leaf, omnivore: Utensils, piscivore: Fish }[value],
  label: { carnivore: 'Meat', herbivore: 'Plants', omnivore: 'Both', piscivore: 'Fish' }[value],
}));
const ERA_OPTIONS = ERAS.map((value) => ({
  value,
  icon: { Triassic: Mountain, Jurassic: TreePalm, Cretaceous: Flower2 }[value],
  label: value,
}));
const SIZE_OPTIONS = SIZE_BANDS.map((value) => ({
  value,
  icon: { small: Rabbit, medium: Car, large: Bus, giant: Building2 }[value],
  label: SIZE_BAND_LABELS[value],
}));
const HABITAT_OPTIONS = HABITATS.map((value) => ({
  value,
  icon: { land: Footprints, flying: Feather, swimming: Waves }[value],
  label: { land: 'Land', flying: 'Flying', swimming: 'Swimming' }[value],
}));

type ListKey = 'diets' | 'eras' | 'sizes' | 'habitats';

/** Lucide, decorative, at the chip size (DESIGN.md, Icons). */
const ICON = { size: 20, strokeWidth: 2.25, 'aria-hidden': 'true', focusable: 'false' } as const;

/** One filter chip: a pill that is filled while it is on. */
function Chip({
  icon: Icon,
  label,
  on,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`${styles.chip} ${on ? '' : 'secondary'}`}
      aria-pressed={on}
      onClick={onClick}
    >
      <Icon {...ICON} />
      {label}
    </button>
  );
}

function FilterGroup<T extends string>({
  legend,
  options,
  chosen,
  onToggle,
}: {
  legend: string;
  options: { value: T; icon: LucideIcon; label: string }[];
  chosen: T[];
  onToggle: (value: T) => void;
}) {
  return (
    <fieldset className={styles.group}>
      <legend>{legend}</legend>
      <div className={styles.chips}>
        {options.map((option) => (
          <Chip
            key={option.value}
            icon={option.icon}
            label={option.label}
            on={chosen.includes(option.value)}
            onClick={() => onToggle(option.value)}
          />
        ))}
      </div>
    </fieldset>
  );
}

/** Browse every Creature as a card, with search, filters and Favourites (§11.1, F5, F6). */
export function BrowsePage() {
  const [params, setParams] = useSearchParams();
  const favourites = useSavedState((state) => state.progress.favourites);
  const filters = filtersFromParams(params);
  const results = filterCreatures(creatures, filters, favourites);
  const searchId = useId();

  const update = (next: BrowseFilters) => setParams(filtersToParams(next), { replace: true });
  const toggle = <K extends ListKey>(key: K, value: BrowseFilters[K][number]) => {
    const current = filters[key] as string[];
    const nextList = current.includes(value)
      ? current.filter((item) => item !== value)
      : [...current, value];
    update({ ...filters, [key]: nextList });
  };

  return (
    <>
      <h1>Browse Creatures</h1>
      <form className={styles.search} role="search" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor={searchId} className={styles.searchLabel}>
          Search by name
        </label>
        <span className={styles.searchField}>
          <Search {...ICON} className={styles.searchIcon} />
          <input
            id={searchId}
            type="search"
            className={styles.searchInput}
            placeholder="Try “rex”"
            autoComplete="off"
            value={filters.query}
            onChange={(event) => update({ ...filters, query: event.target.value })}
          />
        </span>
      </form>

      <div className={`panel ${styles.filters}`}>
        <FilterGroup
          legend="What it ate"
          options={DIET_OPTIONS}
          chosen={filters.diets}
          onToggle={(value) => toggle('diets', value)}
        />
        <FilterGroup
          legend="When it lived"
          options={ERA_OPTIONS}
          chosen={filters.eras}
          onToggle={(value) => toggle('eras', value)}
        />
        <FilterGroup
          legend="How big"
          options={SIZE_OPTIONS}
          chosen={filters.sizes}
          onToggle={(value) => toggle('sizes', value)}
        />
        <FilterGroup
          legend="How it moved"
          options={HABITAT_OPTIONS}
          chosen={filters.habitats}
          onToggle={(value) => toggle('habitats', value)}
        />
        <fieldset className={styles.group}>
          <legend>Mine</legend>
          <div className={styles.chips}>
            <Chip
              icon={Heart}
              label="Favourites"
              on={filters.favouritesOnly}
              onClick={() => update({ ...filters, favouritesOnly: !filters.favouritesOnly })}
            />
          </div>
        </fieldset>
      </div>

      <div className={styles.summary}>
        <p role="status" aria-live="polite">
          {results.length === creatures.length
            ? `Showing ${creatures.length === 1 ? 'the only Creature' : `all ${creatures.length} Creatures`}`
            : `Found ${results.length} of ${creatures.length} ${creatures.length === 1 ? 'Creature' : 'Creatures'}`}
        </p>
        <button
          type="button"
          className="secondary"
          disabled={!hasActiveFilters(filters)}
          onClick={() => update(emptyFilters)}
        >
          Clear filters
        </button>
      </div>

      {results.length > 0 ? (
        <CreatureGrid creatures={results} label="Creatures" />
      ) : (
        <div className={styles.empty}>
          <p className={styles.emptyIcon} aria-hidden="true">
            🦕❓
          </p>
          <h2>No Creatures match that</h2>
          <p>
            {filters.favouritesOnly && favourites.length === 0
              ? 'You have no Favourites yet. Tap a heart on a Creature to add it.'
              : 'Try fewer filters or a different name.'}
          </p>
          <button type="button" onClick={() => update(emptyFilters)}>
            Clear filters
          </button>
        </div>
      )}
    </>
  );
}
