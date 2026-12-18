import { Heart } from 'lucide-react';
import { useSavedState } from '../lib/storage/store';
import styles from './FavouriteButton.module.css';

/** The heart that adds a Creature to Favourites or removes it (F6). */
export function FavouriteButton({
  id,
  name,
  showLabel = false,
}: {
  id: string;
  name: string;
  showLabel?: boolean;
}) {
  const isFavourite = useSavedState((state) => state.progress.favourites.includes(id));
  const toggleFavourite = useSavedState((state) => state.toggleFavourite);
  const label = isFavourite ? `Remove ${name} from Favourites` : `Add ${name} to Favourites`;
  return (
    <button
      type="button"
      className={`secondary ${styles.heart}`}
      aria-pressed={isFavourite}
      aria-label={showLabel ? undefined : label}
      title={label}
      onClick={() => toggleFavourite(id)}
    >
      <Heart
        aria-hidden="true"
        focusable="false"
        className={styles.icon}
        size={22}
        strokeWidth={2.25}
        fill={isFavourite ? 'currentColor' : 'none'}
      />
      {showLabel && <span>{isFavourite ? 'Favourite' : 'Add to Favourites'}</span>}
    </button>
  );
}
