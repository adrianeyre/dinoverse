import { Link } from 'react-router';
import type { Creature } from '../data/schema';
import { assetUrl } from '../data';
import { cardImage, kindOf } from '../data/derived';
import { FavouriteButton } from './FavouriteButton';
import styles from './CreatureCard.module.css';

/** A Creature card: thumbnail, name and kind, linking to its page, with a Favourite heart. */
export function CreatureCard({
  creature,
  compact = false,
}: {
  creature: Creature;
  compact?: boolean;
}) {
  const name = creature.nickname ?? creature.name;
  return (
    <article className={`${styles.card} ${compact ? styles.compact : ''}`}>
      <Link to={`/creatures/${creature.id}`} className={`${styles.link} inline`}>
        <span className={styles.frame}>
          <img
            src={assetUrl(cardImage(creature))}
            alt=""
            className={styles.thumb}
            loading="lazy"
            decoding="async"
            width={480}
            height={270}
          />
        </span>
        <span className={styles.text}>
          <span className={styles.name}>{name}</span>
          <span className={styles.kind}>
            {kindOf(creature).short} · {creature.period}
          </span>
        </span>
      </Link>
      {!compact && (
        <div className={styles.heart}>
          <FavouriteButton id={creature.id} name={name} />
        </div>
      )}
    </article>
  );
}
