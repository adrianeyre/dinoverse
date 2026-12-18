import { Award, BookOpen, Search } from 'lucide-react';
import { Link } from 'react-router';
import { assetUrl, badges, creatures } from '../../data';
import type { Creature } from '../../data/schema';
import { cardImage } from '../../data/derived';
import { useSilhouette } from '../../lib/silhouette';
import { useSavedState } from '../../lib/storage/store';
import { formatDate } from './format';
import { RankCard, StreakNote } from './RankCard';
import styles from './CollectionPage.module.css';

const nameOf = (creature: Creature) => creature.nickname ?? creature.name;

/** A Sticker still to find: the Creature's shape in shadow, with a hint (R1). */
function MysterySticker({ creature }: { creature: Creature }) {
  const file = creature.image.file;
  const src = useSilhouette(file);
  return (
    <li className={`${styles.sticker} ${styles.locked}`}>
      <span className={styles.mystery} role="img" aria-label="A Creature still to find">
        {src ? (
          <img src={src} alt="" className={styles.shadow} width={480} height={270} />
        ) : (
          <span aria-hidden="true">?</span>
        )}
      </span>
      <span className={styles.name}>Still to find</span>
    </li>
  );
}

/** My Collection (R1, R1b, R2): every Sticker slot, every Badge and the current Rank. */
export function CollectionPage() {
  const stickers = useSavedState((state) => state.progress.stickers);
  const earnedBadges = useSavedState((state) => state.progress.badges);
  const streak = useSavedState((state) => state.progress.streak);
  const level = useSavedState((state) => state.settings.level);

  const stickerDates = new Map(stickers.map((sticker) => [sticker.id, sticker.earned]));
  const badgeDates = new Map(earnedBadges.map((badge) => [badge.id, badge.earned]));
  const found = creatures.filter((creature) => stickerDates.has(creature.id)).length;
  const badgesWon = badges.filter((badge) => badgeDates.has(badge.id)).length;

  return (
    <>
      <h1>My Collection</h1>
      <p className={styles.lead}>
        {level === 'easy'
          ? 'Find a Sticker for every Creature, and win Badges too!'
          : 'There is one Sticker for every Creature. Meet a Creature and finish its Mini quiz to find its Sticker. Quizzes, games and daily visits win Badges.'}
      </p>
      <p className={`actions ${styles.links}`}>
        <Link to="/journal" className="button secondary">
          <BookOpen aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} /> My Journal
        </Link>
      </p>

      <div className={styles.status}>
        <RankCard badgeCount={earnedBadges.length} level={level} />
        <StreakNote streak={streak} level={level} />
      </div>

      <section aria-labelledby="stickers-heading" className={styles.section}>
        <h2 id="stickers-heading">
          Stickers{' '}
          <span className={styles.count}>
            {found} of {creatures.length} found
          </span>
        </h2>
        {found === 0 && (
          <p className={styles.empty}>
            <Search
              aria-hidden="true"
              focusable="false"
              size={20}
              strokeWidth={2.25}
              className={styles.emptyIcon}
            />
            <span>
              {level === 'easy'
                ? 'No Stickers yet. Meet a Creature and do its quiz to find one!'
                : 'No Stickers yet. Meet a Creature and finish its Mini quiz to earn its Sticker.'}{' '}
              <Link to="/browse">Find a Creature</Link>
            </span>
          </p>
        )}
        <ul className={styles.grid} aria-label="Stickers">
          {creatures.map((creature) => {
            const earned = stickerDates.get(creature.id);
            if (!earned) return <MysterySticker key={creature.id} creature={creature} />;
            return (
              <li key={creature.id} className={styles.sticker}>
                <Link to={`/creatures/${creature.id}`} className={`${styles.stickerLink} inline`}>
                  <img
                    src={assetUrl(cardImage(creature))}
                    alt=""
                    className={styles.thumb}
                    loading="lazy"
                    width={480}
                    height={270}
                  />
                  <span className={styles.name}>{nameOf(creature)}</span>
                </Link>
                <span className={styles.date}>Earned {formatDate(earned)}</span>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="badges-heading" className={styles.section}>
        <h2 id="badges-heading">
          Badges{' '}
          <span className={styles.count}>
            {badgesWon} of {badges.length} won
          </span>
        </h2>
        {badgesWon === 0 && (
          <p className={styles.empty}>
            <Award
              aria-hidden="true"
              focusable="false"
              size={20}
              strokeWidth={2.25}
              className={styles.emptyIcon}
            />
            <span>
              No Badges yet. Finish a quiz or a game to win your first one.{' '}
              <Link to="/games">Play a game</Link>
            </span>
          </p>
        )}
        <ul className={styles.badges} aria-label="Badges">
          {badges.map((badge) => {
            const earned = badgeDates.get(badge.id);
            return (
              <li key={badge.id} className={`${styles.badge} ${earned ? '' : styles.lockedBadge}`}>
                <span className={styles.medal} aria-hidden="true">
                  {badge.icon}
                </span>
                <span className={styles.badgeText}>
                  <span className={styles.name}>{badge.name}</span>
                  <span className={styles.description}>{badge.description}</span>
                  <span className={styles.date}>
                    {earned ? `Earned ${formatDate(earned)}` : 'Not won yet'}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
