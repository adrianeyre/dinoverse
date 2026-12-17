/**
 * Footprint Tracker (PRD §8.6 G7): follow a trail of footprints in the mud and pick the
 * Creature that made them. A miss brings a gentle hint; after the last hint the Creature is
 * revealed kindly.
 */
import { Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { assetUrl } from '../../../data';
import { seededRandom, type Random } from '../../quiz/generate';
import { CreatureChoice, Reveal } from '../footprints/GamePieces';
import { fewerOptions, type FootprintCreature } from '../footprints/footprints';
import pieces from '../footprints/GamePieces.module.css';
import type { GameProps } from '../types';
import { MAX_MISSES, buildTrackRounds, trackerHint, trailPrints } from './tracker';
import styles from './FootprintTracker.module.css';

function Trail({ creature }: { creature: FootprintCreature }) {
  const prints = useMemo(() => trailPrints(), []);
  return (
    <div
      className={styles.trail}
      role="img"
      aria-label={`A trail of footprints in the mud. Each print is ${creature.footprint.alt.replace(/^A /, 'a ').replace(/^Two /, 'two ')}`}
    >
      {prints.map((print, i) => (
        <img
          key={i}
          src={assetUrl(creature.footprint.file)}
          alt=""
          className={`${pieces.footprint} ${styles.print}`}
          style={{
            left: `${print.x}%`,
            top: `${print.y}%`,
            transform: `translate(-50%, -50%) rotate(${print.rotate}deg)`,
          }}
          draggable={false}
        />
      ))}
    </div>
  );
}

export default function FootprintTrackerGame({
  level,
  complete,
  random,
}: GameProps & { random?: Random }) {
  const [rounds] = useState(() => buildTrackRounds(level, random ?? seededRandom(Date.now())));
  const [index, setIndex] = useState(0);
  const [tried, setTried] = useState<ReadonlySet<string>>(new Set());
  const [result, setResult] = useState<'guessed' | 'revealed' | null>(null);
  const [firstLook, setFirstLook] = useState(0);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const finished = useRef(false);
  const expert = level === 'expert';

  const round = rounds[index]!;
  const misses = tried.size;
  const hint = trackerHint(round.creature, level, misses);
  const options =
    misses >= 2 ? fewerOptions(round.options, round.creature.id, tried) : round.options;

  useEffect(() => {
    if (index > 0) promptRef.current?.focus();
  }, [index]);

  const pick = (id: string) => {
    if (result) return;
    if (id === round.creature.id) {
      setResult('guessed');
      if (misses === 0) setFirstLook((n) => n + 1);
      return;
    }
    const nowTried = new Set(tried).add(id);
    setTried(nowTried);
    const untried = round.options.filter(
      (option) => option.id !== round.creature.id && !nowTried.has(option.id),
    );
    if (nowTried.size >= MAX_MISSES || untried.length === 0) setResult('revealed');
  };

  const last = index === rounds.length - 1;
  const next = () => {
    if (!last) {
      setIndex(index + 1);
      setTried(new Set());
      setResult(null);
      return;
    }
    if (finished.current) return;
    finished.current = true;
    complete({
      summary: expert
        ? `You followed ${rounds.length} trails and spotted ${firstLook} of them at first look!`
        : `You followed ${rounds.length} trails!`,
    });
  };

  return (
    <div className={styles.game}>
      <p className={pieces.progress}>
        Trail {index + 1} of {rounds.length}
      </p>
      {result ? (
        <Reveal
          key={round.creature.id}
          creature={round.creature}
          guessed={result === 'guessed'}
          nextLabel={last ? 'Finish' : 'Next trail'}
          onNext={next}
        />
      ) : (
        <>
          <h2 ref={promptRef} tabIndex={-1} className={pieces.prompt}>
            {expert
              ? 'Who left this trackway? Look at the shape of each print.'
              : 'Who made these footprints?'}
          </h2>
          <Trail creature={round.creature} />
          <div role="status">
            {hint && (
              <p className={styles.hint}>
                <Search
                  aria-hidden="true"
                  focusable="false"
                  strokeWidth={2.25}
                  size={24}
                  className={styles.hintIcon}
                />
                <span>{misses >= 2 ? `Here is a big clue. ${hint}` : `Not this one. ${hint}`}</span>
              </p>
            )}
          </div>
          <ul className={pieces.choices} aria-label="Pick a Creature" data-count={options.length}>
            {options.map((option) => (
              <li key={option.id}>
                <CreatureChoice
                  creature={option}
                  withPicture
                  tried={tried.has(option.id)}
                  onPick={() => pick(option.id)}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
