import { Link, useParams } from 'react-router';
import { ArrowLeft, Hourglass, Timer } from 'lucide-react';
import { creatures, getCreature } from '../../data';
import { CreatureGrid } from '../../components/CreatureGrid';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { useSavedState } from '../../lib/storage/store';
import { CreatureNotFound } from '../dinosaurs/CreatureNotFound';
import { describeGap, gapBetween, gapFacts, justMissed, roundMya, sameTimeAs } from './same-time';
import styles from './SameTimePage.module.css';

const nameOf = (creature: { name: string; nickname?: string }) =>
  creature.nickname ?? creature.name;

/** "Who lived at the same time?" (#73, PRD §8.4 T3): overlap and gaps, all from `mya` data. */
export function SameTimePage() {
  const { id } = useParams();
  const creature = getCreature(id);
  const level = useSavedState((state) => state.settings.level);
  if (!creature) return <CreatureNotFound />;

  const name = nameOf(creature);
  const together = sameTimeAs(creature, creatures);
  const missed = justMissed(creature, creatures);
  const facts = gapFacts(creature, creatures).map((gap) => ({
    key: `${gap.older.id}-${gap.younger.id}`,
    surprising: gap.surprising,
    ...describeGap(creature, gap, level),
  }));
  const others = creatures
    .filter((other) => other.id !== creature.id && gapBetween(other.mya, creature.mya) > 0)
    .sort((a, b) => b.mya.from - a.mya.from);
  const when = `${roundMya(creature.mya.from)} to ${roundMya(creature.mya.to)} million years ago`;

  return (
    <article className={styles.page}>
      <Link to={`/creatures/${creature.id}`} className={styles.back}>
        <ArrowLeft aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
        Back to {name}
      </Link>
      <h1>Who lived at the same time as {name}?</h1>
      <p className={styles.lead}>
        {level === 'easy'
          ? `${name} lived ${when}.`
          : `${name} lived from about ${when}, in the ${creature.period}.`}
      </p>

      <section aria-labelledby="same-time">
        <h2 id="same-time">Lived at the same time</h2>
        {together.length > 0 ? (
          <>
            <p>
              {level === 'easy'
                ? `These Creatures were alive when ${name} was.`
                : `These Creatures were alive during some of the same time as ${name}. They did not all live in the same place.`}
            </p>
            <CreatureGrid
              creatures={together}
              compact
              label={`Lived at the same time as ${name}`}
            />
          </>
        ) : (
          <p>
            No other Creature in Dinoverse lived at the same time as {name}. More Creatures are on
            their way!
          </p>
        )}
        {missed.length > 0 && (
          <p className={styles.note}>
            <Timer
              className={styles.noteIcon}
              aria-hidden="true"
              focusable="false"
              size={20}
              strokeWidth={2.25}
            />
            <span>
              {name} only just missed{' '}
              {missed.map((other, index) => (
                <span key={other.id}>
                  {index > 0 && (index === missed.length - 1 ? ' and ' : ', ')}
                  <Link to={`/creatures/${other.id}`} className="inline">
                    {nameOf(other)}
                  </Link>
                </span>
              ))}
              .{' '}
              {level === 'easy'
                ? 'One came along just as the other was gone.'
                : 'Their fossils meet at the same moment in time but never overlap, so we can’t say they met.'}
            </span>
          </p>
        )}
      </section>

      {facts.length > 0 && (
        <section aria-labelledby="gaps">
          <h2 id="gaps">
            {facts.some((fact) => fact.surprising) ? 'Surprising gaps' : 'Never met'}
          </h2>
          <ul className={styles.facts}>
            {facts.map((fact) => (
              <li key={fact.key} className={styles.fact}>
                <span>
                  <strong className={styles.headline}>{fact.headline}</strong> {fact.detail}
                </span>
                <ReadAloudButton
                  compact
                  text={`${fact.headline} ${fact.detail}`}
                  ariaLabel={`Read aloud: ${fact.headline}`}
                />
              </li>
            ))}
          </ul>
        </section>
      )}

      {others.length > 0 && (
        <section aria-labelledby="other-times">
          <h2 id="other-times">Lived at other times</h2>
          <ul className={styles.others}>
            {others.map((other) => {
              const gap = roundMya(gapBetween(other.mya, creature.mya));
              const earlier = other.mya.to >= creature.mya.from;
              return (
                <li key={other.id}>
                  <Link to={`/creatures/${other.id}`} className={styles.other}>
                    <span className={styles.otherName}>{nameOf(other)}</span>
                    <span className={styles.otherWhen}>
                      About {gap} million years {earlier ? 'before' : 'after'} {name}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <Link to="/timeline" className="button secondary">
        <Hourglass aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
        Explore the timeline
      </Link>
    </article>
  );
}
