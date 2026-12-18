import {
  Award,
  CircleHelp,
  Mountain,
  Palette,
  PencilLine,
  Search,
  Sticker,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { assetUrl, badges, creatures, getCreature } from '../../data';
import { cardImage } from '../../data/derived';
import { useSavedState } from '../../lib/storage/store';
import { CreationPreview, PaintingPreview } from '../creative/previews';
import { VolcanoPreview } from '../volcano/VolcanoPreview';
import { GAMES } from '../games/registry';
import { BIG_QUIZ_ID } from '../quiz/rewards';
import { formatDate } from './format';
import { RankCard, StreakNote } from './RankCard';
import styles from './CollectionPage.module.css';
import journal from './JournalPage.module.css';

/** A quiz id (`big` or `mini:<creature-id>`) as words. */
function quizName(quizId: string): string {
  if (quizId === BIG_QUIZ_ID) return 'Big quiz';
  const creature = getCreature(quizId.replace(/^mini:/, ''));
  return creature ? `${creature.nickname ?? creature.name} Mini quiz` : 'A quiz';
}

const ICON = { 'aria-hidden': true, focusable: false, strokeWidth: 2.25 } as const;

/** A dashed "nothing here yet" note: a Lucide icon beside its words. */
function EmptyNote({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <p className={styles.empty}>
      <Icon {...ICON} size={20} className={styles.emptyIcon} />
      <span>{children}</span>
    </p>
  );
}

const stars = (n: number) => '★'.repeat(n) + '☆'.repeat(3 - n);

/**
 * The Palaeontologist Journal (R3): everything the child has done, read from saved state —
 * Creatures met, Stickers, Badges, Rank, quiz scores, creations and Volcanoes.
 */
export function JournalPage() {
  const progress = useSavedState((state) => state.progress);
  const level = useSavedState((state) => state.settings.level);
  const name = useSavedState((state) => state.settings.name);
  const easy = level === 'easy';

  const met = progress.creaturesMet.flatMap((id) => getCreature(id) ?? []);
  const stickerIds = new Set(progress.stickers.map((sticker) => sticker.id));
  const stickerCount = creatures.filter((creature) => stickerIds.has(creature.id)).length;
  const earnedBadges = progress.badges.flatMap((earned) => {
    const badge = badges.find((candidate) => candidate.id === earned.id);
    return badge ? [{ badge, earned: earned.earned }] : [];
  });
  const scores = Object.entries(progress.quizBests).sort(([a], [b]) =>
    quizName(a).localeCompare(quizName(b)),
  );
  const games = GAMES.filter((game) => progress.gameWins[game.id]);
  const { creations, paintings, volcanoes } = progress;

  return (
    <>
      <h1>{name ? `${name}’s Journal` : 'My Journal'}</h1>
      <p className={styles.lead}>
        {easy
          ? 'Your explorer notebook. Here is everything you have done!'
          : 'Your Palaeontologist Journal: a record of every Creature you have met, everything you have won and everything you have made.'}
      </p>

      <div className={styles.status}>
        <RankCard badgeCount={progress.badges.length} level={level} />
        <StreakNote streak={progress.streak} level={level} />
      </div>

      <ul className={journal.stats} aria-label="At a glance">
        <li>
          <span className={journal.statNumber}>{met.length}</span> Creatures met
        </li>
        <li>
          <span className={journal.statNumber}>
            {stickerCount} of {creatures.length}
          </span>{' '}
          Stickers
        </li>
        <li>
          <span className={journal.statNumber}>
            {earnedBadges.length} of {badges.length}
          </span>{' '}
          Badges
        </li>
        <li>
          <span className={journal.statNumber}>{progress.streak.daysVisited}</span> Days exploring
        </li>
        <li>
          <span className={journal.statNumber}>{progress.streak.best}</span> Best streak
        </li>
      </ul>

      <section aria-labelledby="met-heading" className={styles.section}>
        <h2 id="met-heading">Creatures I have met</h2>
        {met.length === 0 ? (
          <EmptyNote icon={Search}>
            You have not met any Creatures yet. <Link to="/browse">Meet one now</Link>
          </EmptyNote>
        ) : (
          <ul className={styles.grid} aria-label="Creatures met">
            {met.map((creature) => (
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
                  <span className={styles.name}>{creature.nickname ?? creature.name}</span>
                </Link>
                {stickerIds.has(creature.id) && (
                  <span className={`${styles.date} ${journal.found}`}>
                    <Sticker {...ICON} size={18} /> Sticker found
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className={`actions ${journal.after}`}>
          <Link to="/collection" className="button secondary">
            <Award {...ICON} size={20} /> See all my Stickers and Badges
          </Link>
        </p>
      </section>

      <section aria-labelledby="journal-badges-heading" className={styles.section}>
        <h2 id="journal-badges-heading">My Badges</h2>
        {earnedBadges.length === 0 ? (
          <EmptyNote icon={Award}>No Badges yet. Finish a quiz or a game to win one!</EmptyNote>
        ) : (
          <ul className={styles.badges} aria-label="Badges won">
            {earnedBadges.map(({ badge, earned }) => (
              <li key={badge.id} className={styles.badge}>
                <span className={styles.medal} aria-hidden="true">
                  {badge.icon}
                </span>
                <span className={styles.badgeText}>
                  <span className={styles.name}>{badge.name}</span>
                  <span className={styles.date}>Earned {formatDate(earned)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="scores-heading" className={styles.section}>
        <h2 id="scores-heading">My best quiz scores</h2>
        {scores.length === 0 ? (
          <EmptyNote icon={CircleHelp}>
            No quiz scores yet. <Link to="/quiz">Try a quiz</Link>
          </EmptyNote>
        ) : (
          <>
            <p>
              {easy
                ? `You have finished ${progress.quizzesCompleted} ${progress.quizzesCompleted === 1 ? 'quiz' : 'quizzes'}.`
                : `Quizzes finished: ${progress.quizzesCompleted}. These are your personal bests.`}
            </p>
            <ul className={journal.scores} aria-label="Personal bests">
              {scores.map(([quizId, best]) => (
                <li key={quizId} className={journal.score}>
                  <span className={styles.name}>{quizName(quizId)}</span>
                  <span className={styles.date}>
                    Best: {best.score} out of {best.total}{' '}
                    <span
                      className={journal.stars}
                      role="img"
                      aria-label={`${best.stars} out of 3 stars`}
                    >
                      {stars(best.stars)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        {games.length > 0 && (
          <>
            <h3 className={journal.subhead}>Games I have finished</h3>
            <ul className={journal.scores} aria-label="Games finished">
              {games.map((game) => {
                const wins = progress.gameWins[game.id] ?? 0;
                return (
                  <li key={game.id} className={journal.score}>
                    <span className={styles.name}>{game.name}</span>
                    <span>
                      {wins} {wins === 1 ? 'time' : 'times'}
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="creations-heading" className={styles.section}>
        <h2 id="creations-heading">My creations</h2>
        {creations.length === 0 && paintings.length === 0 ? (
          <EmptyNote icon={Palette}>
            {easy
              ? 'Nothing here yet. Make your very own dinosaur!'
              : 'Nothing here yet. Design your own dinosaur, or paint a Creature from its page, and it will appear here.'}
          </EmptyNote>
        ) : (
          <ul className={journal.creations} aria-label="Creations">
            {creations.map((creation) => (
              <li key={creation.id}>
                <Link to={`/create/${creation.id}`} className={`${journal.creation} inline`}>
                  <CreationPreview creation={creation} />
                  <span className={styles.name}>{creation.name}</span>
                </Link>
              </li>
            ))}
            {paintings.map((painting) => {
              const creature = getCreature(painting.creatureId);
              return (
                <li key={painting.id}>
                  <Link
                    to={`/creatures/${painting.creatureId}/paint?painting=${encodeURIComponent(painting.id)}`}
                    className={`${journal.creation} inline`}
                  >
                    <PaintingPreview painting={painting} />
                    <span className={styles.name}>
                      {creature ? `My ${creature.nickname ?? creature.name}` : 'My painting'}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
        <p className={`actions ${journal.after}`}>
          <Link to="/create" className="button secondary">
            <PencilLine {...ICON} size={20} /> Design a dinosaur
          </Link>
        </p>
      </section>

      <section aria-labelledby="volcanoes-heading" className={styles.section}>
        <h2 id="volcanoes-heading">My Volcanoes</h2>
        {volcanoes.length === 0 ? (
          <EmptyNote icon={Mountain}>
            {easy
              ? 'No Volcanoes yet. Make one and watch it erupt!'
              : 'No Volcanoes yet. Make one in Volcano Maker, name it and save it, and it will appear here.'}
          </EmptyNote>
        ) : (
          <ul className={journal.creations} aria-label="Volcanoes">
            {volcanoes.map((volcano) => (
              <li key={volcano.id}>
                <Link to={`/volcano/${volcano.id}`} className={`${journal.creation} inline`}>
                  <VolcanoPreview params={volcano.params} />
                  <span className={styles.name}>{volcano.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <p className={`actions ${journal.after}`}>
          <Link to="/volcano" className="button secondary">
            <Mountain {...ICON} size={20} /> Make a Volcano
          </Link>
        </p>
      </section>
    </>
  );
}
