import { Flame } from 'lucide-react';
import type { Level, Streak } from '../../lib/storage/state';
import { rankProgress } from './ranks';
import { streakMessage } from './streak';
import styles from './CollectionPage.module.css';

const moreBadges = (n: number) => `${n} more ${n === 1 ? 'Badge' : 'Badges'}`;

/** The current Rank and how many Badges until the next one (R2). */
export function RankCard({ badgeCount, level }: { badgeCount: number; level: Level }) {
  const { rank, next, toGo, fraction } = rankProgress(badgeCount);
  return (
    <section className={styles.rank} aria-labelledby="rank-heading">
      <span className={styles.rankArt} aria-hidden="true">
        {rank.icon}
      </span>
      <div className={styles.rankBody}>
        <h2 id="rank-heading" className={styles.rankName}>
          <span className={styles.rankLabel}>Your Rank</span> {rank.name}
        </h2>
        {next ? (
          <>
            <p className={styles.rankNext}>
              {level === 'easy'
                ? `${moreBadges(toGo)} to be a ${next.name}!`
                : `Earn ${moreBadges(toGo)} to become a ${next.name}.`}
            </p>
            <progress
              className={styles.rankBar}
              value={Math.round(fraction * 100)}
              max={100}
              aria-label={`Progress to ${next.name}`}
            />
          </>
        ) : (
          <p className={styles.rankNext}>
            {level === 'easy'
              ? 'You reached the top Rank! Amazing!'
              : 'You have reached the top Rank. Amazing exploring!'}
          </p>
        )}
      </div>
    </section>
  );
}

/** The daily streak, said kindly (R4). */
export function StreakNote({ streak, level }: { streak: Streak; level: Level }) {
  return (
    <p className={styles.streak}>
      <Flame
        aria-hidden="true"
        focusable="false"
        size={20}
        strokeWidth={2.25}
        className={styles.streakIcon}
      />
      <span>
        <strong>Daily streak:</strong> {streakMessage(streak, level)}
      </span>
    </p>
  );
}
