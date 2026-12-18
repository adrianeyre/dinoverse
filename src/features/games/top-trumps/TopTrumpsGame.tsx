import {
  BicepsFlexed,
  Gauge,
  Handshake,
  PartyPopper,
  Ruler,
  ThumbsUp,
  Weight,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HonestyLink } from '../../../components/HonestyLink';
import { ReadAloudButton } from '../../../components/ReadAloudButton';
import { assetUrl, creatures as allCreatures } from '../../../data';
import { cardImage, kindOf } from '../../../data/derived';
import type { Creature } from '../../../data/schema';
import type { Level } from '../../../lib/storage/state';
import { seededRandom } from '../../quiz/generate';
import type { GameProps } from '../types';
import {
  ROUNDS,
  STATS,
  compare,
  comparison,
  dealMatch,
  estimateNote,
  formatValue,
  matchSummary,
  roundMessage,
  type RoundResult,
  type Stat,
  type StatId,
} from './logic';
import styles from './TopTrumps.module.css';

const nameOf = (creature: Creature) => creature.nickname ?? creature.name;

/** The icon beside each stat's label. */
const STAT_ICONS: Record<StatId, LucideIcon> = {
  speed: Gauge,
  weight: Weight,
  biteForce: BicepsFlexed,
  length: Ruler,
};

function StatIcon({ id, size = 20 }: { id: StatId; size?: number }) {
  const Icon = STAT_ICONS[id];
  return <Icon aria-hidden="true" focusable="false" strokeWidth={2.25} size={size} />;
}

function StatValue({ stat, creature, level }: { stat: Stat; creature: Creature; level: Level }) {
  const value = stat.value(creature);
  return (
    <>
      <span className={styles.statLabel}>
        <StatIcon id={stat.id} />
        {stat.label[level]}
      </span>
      <span className={styles.statValue}>
        <span className={styles.number}>{formatValue(stat.id, value, level)}</span>
        {stat.estimate && <span className={styles.estimate}>estimate</span>}
      </span>
      {level === 'easy' && <span className={styles.compare}>{comparison(stat.id, value)}</span>}
    </>
  );
}

/** The accessible name of a stat, so "≈" is read as "about". */
const statName = (stat: Stat, creature: Creature, level: Level) =>
  `${stat.label[level]}: ${formatValue(stat.id, stat.value(creature), level).replace('≈ ', 'about ')}${
    stat.estimate ? ', an estimate' : ''
  }`;

function CardFace({
  creature,
  owner,
  level,
  chosen,
  onPick,
}: {
  creature: Creature;
  owner: 'you' | 'computer';
  level: Level;
  chosen: StatId | null;
  onPick?: (stat: StatId) => void;
}) {
  const title = owner === 'you' ? 'Your card' : "The computer's card";
  return (
    <article className={styles.card} aria-label={`${title}: ${nameOf(creature)}`}>
      <p className={styles.owner}>{title}</p>
      <img
        src={assetUrl(cardImage(creature))}
        alt=""
        width={480}
        height={270}
        className={styles.picture}
      />
      <div className={styles.title}>
        <h2 className={styles.name}>{nameOf(creature)}</h2>
        <p className={styles.kind}>{kindOf(creature).short}</p>
      </div>
      <ul className={styles.stats}>
        {STATS.map((stat) => (
          <li key={stat.id}>
            {onPick ? (
              <button
                type="button"
                className={styles.statButton}
                aria-label={`Pick ${statName(stat, creature, level)}`}
                onClick={() => onPick(stat.id)}
              >
                <StatValue stat={stat} creature={creature} level={level} />
              </button>
            ) : (
              <div
                className={`${styles.statRow} ${chosen === stat.id ? styles.chosen : ''}`}
                aria-label={statName(stat, creature, level)}
                role="group"
              >
                <StatValue stat={stat} creature={creature} level={level} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </article>
  );
}

interface Props extends GameProps {
  /** The Creatures to deal from. Defaults to the whole roster. */
  roster?: Creature[];
  seed?: number;
}

/**
 * Dino Top Trumps (PRD §8.6 G8): the child and the computer each get a Creature card. The child
 * picks a stat and the bigger value wins the round. Easy plays 3 rounds, Expert 5.
 */
export function TopTrumps({ level, complete, roster = allCreatures, seed }: Props) {
  const [match] = useState(() =>
    dealMatch(roster, ROUNDS[level], seededRandom(seed ?? Math.floor(Math.random() * 2 ** 31))),
  );
  const [round, setRound] = useState(0);
  const [chosen, setChosen] = useState<StatId | null>(null);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [showWhy, setShowWhy] = useState(false);
  const resultRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (chosen) resultRef.current?.focus();
  }, [chosen]);
  useEffect(() => {
    if (round > 0) headingRef.current?.focus();
  }, [round]);

  const pair = match[round];
  if (!pair) return <p>There are not enough Creatures to play yet.</p>;
  const { player, computer } = pair;
  const wins = results.filter((result) => result === 'win').length;
  const losses = results.filter((result) => result === 'lose').length;
  const last = round === match.length - 1;
  const result = chosen ? compare(player, computer, chosen) : null;

  const pick = (stat: StatId) => {
    if (chosen) return;
    setChosen(stat);
    setResults((done) => [...done, compare(player, computer, stat)]);
  };

  const next = () => {
    if (last) {
      complete({ summary: matchSummary(wins, losses, level) });
      return;
    }
    setChosen(null);
    setShowWhy(false);
    setRound((n) => n + 1);
  };

  const message = result && chosen ? roundMessage(result, chosen, player, computer, level) : '';
  const ResultIcon = result === 'win' ? PartyPopper : result === 'draw' ? Handshake : ThumbsUp;

  return (
    <div className={styles.game}>
      <p className={styles.progress} ref={headingRef} tabIndex={-1}>
        Round {round + 1} of {match.length}
        <span>
          You {wins} · Computer {losses}
        </span>
      </p>
      {!chosen && (
        <p className={styles.instructions}>
          {level === 'easy'
            ? 'Pick a stat. The bigger number wins!'
            : 'Pick the stat you think will beat the computer’s hidden card. The bigger number wins the round.'}
        </p>
      )}

      <div className={styles.table}>
        <CardFace
          creature={player}
          owner="you"
          level={level}
          chosen={chosen}
          onPick={chosen ? undefined : pick}
        />
        {chosen ? (
          <CardFace creature={computer} owner="computer" level={level} chosen={chosen} />
        ) : (
          <div className={`${styles.card} ${styles.hidden}`}>
            <p className={styles.owner}>The computer&apos;s card</p>
            <p className={styles.mystery} aria-hidden="true">
              ❓
            </p>
            <p className={styles.hiddenText}>It is hidden until you pick a stat.</p>
          </div>
        )}
      </div>

      {chosen && result && (
        <div
          className={`${styles.result} ${styles[result]}`}
          ref={resultRef}
          tabIndex={-1}
          role="status"
        >
          <p className={styles.message}>
            <ResultIcon aria-hidden="true" focusable="false" strokeWidth={2.25} size={24} />
            <span>{message}</span>
          </p>
          <div className={styles.actions}>
            <ReadAloudButton text={message} />
            <button type="button" onClick={next}>
              {last ? 'See who won' : 'Next round'}
            </button>
          </div>
        </div>
      )}

      <div className={styles.note}>
        <p>
          <strong>≈</strong> means “about”. Values marked{' '}
          <span className={styles.estimate}>estimate</span> are scientists’ best guesses from
          fossils.
        </p>
        <button
          type="button"
          className="secondary"
          aria-expanded={showWhy}
          onClick={() => setShowWhy((open) => !open)}
        >
          {level === 'easy' ? 'Why are they guesses?' : 'What do the stats mean?'}
        </button>
        {showWhy && (
          <dl className={styles.why}>
            {STATS.map((stat) => {
              const note = estimateNote(stat.id, player);
              return (
                <div key={stat.id}>
                  <dt>
                    <StatIcon id={stat.id} size={18} />
                    {stat.label[level]}
                  </dt>
                  <dd>
                    {level === 'expert' && <>{stat.meaning} </>}
                    {note ?? 'Worked out by measuring fossil skeletons.'}
                  </dd>
                </div>
              );
            })}
          </dl>
        )}
        {showWhy && (
          <p>
            <HonestyLink topic="how" />
          </p>
        )}
      </div>
    </div>
  );
}

export default function TopTrumpsGame(props: GameProps) {
  return <TopTrumps {...props} />;
}
