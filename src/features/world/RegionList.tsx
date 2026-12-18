import type { ReactNode } from 'react';
import type { Region } from '../../data/schema';
import { REGION_ART } from './world-art';
import { creatureCount } from './regions';
import styles from './RegionList.module.css';

export interface RegionListItem {
  region: Region;
  /** How many Creatures were found there, shown as the badge. */
  count: number;
}

interface Props {
  /** The list's accessible name, for example "Regions". */
  label: string;
  items: RegionListItem[];
  /** The region being looked at (its button is pressed). */
  selected?: string | null;
  /** The region pointed at on the map or in this list (WorldMap's `legend` gives it). */
  highlighted?: string | null;
  onSelect: (regionId: string) => void;
  /** Keeps hold of each button, so focus can go back to it when a panel closes. */
  buttonRef?: (regionId: string, node: HTMLButtonElement | null) => void;
  /** Replaces the button's name, for example "Asia: fossils of 41 Creatures". */
  describe?: (item: RegionListItem) => string;
  /** A small icon before each name, for example a bone on the fossil map. */
  icon?: ReactNode;
}

/**
 * The continents beside the world map: each a real button with its map colour, its name and how
 * many Creatures were found there. It is the keyboard and screen-reader route into the map, and
 * the key to its colours. Each button carries `data-region`, so WorldMap can tell which one is
 * pointed at or focused and light that continent up on the map.
 */
export function RegionList({
  label,
  items,
  selected,
  highlighted,
  onSelect,
  buttonRef,
  describe,
  icon,
}: Props) {
  return (
    <ul className={styles.list} aria-label={label}>
      {items.map((item) => {
        const { region, count } = item;
        return (
          <li key={region.id}>
            <button
              type="button"
              ref={buttonRef ? (node) => buttonRef(region.id, node) : undefined}
              data-region={region.id}
              data-highlighted={highlighted === region.id ? 'true' : undefined}
              className={[styles.item, count === 0 ? styles.empty : ''].join(' ')}
              aria-pressed={selected === region.id}
              aria-label={describe?.(item)}
              onClick={() => onSelect(region.id)}
            >
              <span
                aria-hidden="true"
                className={styles.swatch}
                style={{ background: REGION_ART[region.id]?.fill }}
              />
              {icon && (
                <span aria-hidden="true" className={styles.icon}>
                  {icon}
                </span>
              )}
              <span className={styles.name}>
                {region.name}
                {!describe && <span className="visually-hidden">, {creatureCount(count)}</span>}
              </span>
              <span aria-hidden="true" className={styles.count}>
                {count}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
