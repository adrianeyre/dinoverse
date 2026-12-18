/**
 * Small pieces shared by Guess the Dino and Footprint Tracker: a Creature choice button and the
 * kind reveal at the end of each round.
 */
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { assetUrl } from '../../../data';
import { cardImage } from '../../../data/derived';
import type { Creature } from '../../../data/schema';
import { ReadAloudButton } from '../../../components/ReadAloudButton';
import { shortName } from '../../quiz/generate';
import styles from './GamePieces.module.css';

/** A footprint drawing on a muddy card. */
export function FootprintPicture({
  creature,
  className,
}: {
  creature: Pick<Creature, 'footprint'>;
  className?: string;
}) {
  if (!creature.footprint) return null;
  return (
    <img
      src={assetUrl(creature.footprint.file)}
      alt={creature.footprint.alt}
      className={[styles.footprint, className].filter(Boolean).join(' ')}
      draggable={false}
    />
  );
}

/**
 * One answer option. A tried option stays on the board (so nothing jumps about) but is marked
 * gently and cannot be picked again.
 */
export function CreatureChoice({
  creature,
  withPicture,
  tried,
  onPick,
}: {
  creature: Creature;
  withPicture: boolean;
  tried: boolean;
  onPick: () => void;
}) {
  const name = shortName(creature);
  return (
    <button
      type="button"
      className={`secondary ${styles.choice}`}
      data-tried={tried}
      aria-disabled={tried}
      aria-label={tried ? `${name} (not this one)` : name}
      onClick={() => {
        if (!tried) onPick();
      }}
    >
      {withPicture && (
        <img src={assetUrl(cardImage(creature))} alt="" className={styles.choicePicture} />
      )}
      <span className={styles.choiceName}>{name}</span>
      {tried && (
        <span className={styles.notThis} aria-hidden="true">
          Not this one
        </span>
      )}
    </button>
  );
}

/** The Creature, shown in full colour with its name and a link to its page. */
export function Reveal({
  creature,
  guessed,
  nextLabel,
  onNext,
}: {
  creature: Creature;
  /** True when the child picked it; false when it was revealed after the last clue. */
  guessed: boolean;
  nextLabel: string;
  onNext: () => void;
}) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => headingRef.current?.focus(), []);
  const name = shortName(creature);
  return (
    <section className={styles.reveal} aria-labelledby={`reveal-${creature.id}`}>
      <h2 id={`reveal-${creature.id}`} ref={headingRef} tabIndex={-1}>
        {guessed ? `Yes! It was ${name}!` : `It was ${name}! Now you know.`}
      </h2>
      <img
        src={assetUrl(cardImage(creature))}
        alt={creature.image.alt}
        className={styles.revealPicture}
      />
      <ReadAloudButton text={creature.name} label="Hear the name" />
      <div className={styles.actions}>
        <button type="button" onClick={onNext}>
          {nextLabel}
        </button>
        <Link to={`/creatures/${creature.id}`} className="button secondary">
          Visit {name}’s page
        </Link>
      </div>
    </section>
  );
}
