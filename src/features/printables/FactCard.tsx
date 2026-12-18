import { assetUrl } from '../../data';
import { cardImage, kindOf } from '../../data/derived';
import type { Creature } from '../../data/schema';
import type { Level } from '../../lib/storage/state';
import { cardFactFor, cardStatsFor } from './printables';
import styles from './FactCard.module.css';

/**
 * A printable fact card (PRD C5), built only from the Creature's data: picture, name, kind,
 * five key stats and one fact in the current Level's wording. `size="large"` prints it at
 * twice trading-card size. The dashed edge is the cut line.
 */
export function FactCard({
  creature,
  level,
  size = 'card',
}: {
  creature: Creature;
  level: Level;
  size?: 'card' | 'large';
}) {
  const name = creature.nickname ?? creature.name;
  const image = cardImage(creature);
  const alt = image === creature.image.file ? creature.image.alt : `A 3D picture of ${name}.`;
  return (
    <article
      className={`${styles.cut} ${size === 'large' ? styles.large : ''}`}
      aria-label={`Fact card: ${name}`}
      data-level={level}
    >
      <div className={styles.card}>
        <h3 className={styles.name}>{name}</h3>
        <p className={styles.kind}>
          {kindOf(creature).short}
          {creature.nickname ? ` · ${creature.name}` : ''}
        </p>
        <img className={styles.picture} src={assetUrl(image)} alt={alt} />
        <dl className={styles.stats}>
          {cardStatsFor(creature, level).map(({ label, value }) => (
            <div key={label} className={styles.stat}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <p className={styles.fact}>
          <strong>{level === 'easy' ? 'Did you know? ' : 'Fact: '}</strong>
          {cardFactFor(creature, level)}
        </p>
      </div>
    </article>
  );
}
