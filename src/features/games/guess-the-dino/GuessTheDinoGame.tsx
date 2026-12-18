/**
 * Guess the Dino (PRD §8.6 G3): look at a clue, guess the Creature, then meet it. Each miss
 * adds an easier clue, and after the last clue the Creature is revealed kindly.
 */
import { Lightbulb } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { HonestyLink } from '../../../components/HonestyLink';
import { SoundClipButton } from '../../../components/SoundClipButton';
import { assetUrl } from '../../../data';
import { playChime } from '../../../lib/sounds';
import { seededRandom, type Random } from '../../quiz/generate';
import { CreatureChoice, Reveal } from '../footprints/GamePieces';
import { fewerOptions } from '../footprints/footprints';
import pieces from '../footprints/GamePieces.module.css';
import type { GameProps } from '../types';
import { buildRounds, cluesAfter, outOfClues, type Clue } from './clues';
import { useSilhouette } from '../../../lib/silhouette';
import styles from './GuessTheDino.module.css';

function SilhouetteClue({ file, alt }: { file: string; alt: string }) {
  const src = useSilhouette(file);
  return src ? (
    <img src={src} alt={alt} className={styles.silhouette} draggable={false} />
  ) : (
    <div role="img" aria-label={alt} className={styles.placeholder}>
      <span aria-hidden="true">?</span>
    </div>
  );
}

function ClueCard({ clue, expert }: { clue: Clue; expert: boolean }) {
  switch (clue.kind) {
    case 'silhouette':
      return (
        <figure className={styles.clue}>
          <SilhouetteClue file={clue.file} alt={clue.alt} />
          <figcaption>{expert ? 'Its shadow, seen from the side' : 'Its shadow'}</figcaption>
        </figure>
      );
    case 'footprint':
      return (
        <figure className={styles.clue}>
          <img
            src={assetUrl(clue.file)}
            alt={clue.alt}
            className={`${pieces.footprint} ${styles.print}`}
            draggable={false}
          />
          <figcaption>
            {expert ? 'Its footprint (the mark its foot left in the mud)' : 'Its footprint'}
          </figcaption>
        </figure>
      );
    case 'roar':
      return (
        <figure className={styles.clue}>
          <SoundClipButton file={clue.file} label={expert ? 'Hear its call' : 'Listen'} />
          <figcaption>
            <span className={styles.roarText}>{clue.description}</span>{' '}
            <strong>{clue.label}.</strong> This sound is a guess. <HonestyLink topic="sound" />
          </figcaption>
        </figure>
      );
    case 'fact':
      return (
        <p className={styles.fact}>
          <Lightbulb
            aria-hidden="true"
            focusable="false"
            strokeWidth={2.25}
            size={24}
            className={styles.factIcon}
          />
          <span>{clue.text}</span>
        </p>
      );
  }
}

export default function GuessTheDinoGame({
  level,
  complete,
  random,
}: GameProps & { random?: Random }) {
  const [rounds] = useState(() => buildRounds(level, random ?? seededRandom(Date.now())));
  const [index, setIndex] = useState(0);
  const [tried, setTried] = useState<ReadonlySet<string>>(new Set());
  const [result, setResult] = useState<'guessed' | 'revealed' | null>(null);
  const [firstGo, setFirstGo] = useState(0);
  const [guessed, setGuessed] = useState(0);
  const promptRef = useRef<HTMLHeadingElement>(null);
  const finished = useRef(false);
  const expert = level === 'expert';

  const round = rounds[index]!;
  const misses = tried.size;
  const { clues, fewerOptions: fewer } = cluesAfter(round.steps, misses);
  const options = fewer ? fewerOptions(round.options, round.creature.id, tried) : round.options;

  // Move focus to the new prompt when the next round starts.
  useEffect(() => {
    if (index > 0) promptRef.current?.focus();
  }, [index]);

  const pick = (id: string) => {
    if (result) return;
    if (id === round.creature.id) {
      setResult('guessed');
      playChime('correct');
      setGuessed((n) => n + 1);
      if (misses === 0) setFirstGo((n) => n + 1);
      return;
    }
    const nowTried = new Set(tried).add(id);
    setTried(nowTried);
    const untried = round.options.filter(
      (option) => option.id !== round.creature.id && !nowTried.has(option.id),
    );
    if (outOfClues(round.steps, nowTried.size) || untried.length === 0) setResult('revealed');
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
    const total = rounds.length;
    complete({
      summary: expert
        ? `You met ${total} Creatures and guessed ${guessed} of them, ${firstGo} on the first go!`
        : `You met ${total} Creatures and guessed ${guessed}!`,
    });
  };

  const feedback =
    misses === 0
      ? ''
      : fewer
        ? 'Not this one. Here are fewer to choose from.'
        : `Not this one. Here is clue ${misses + 1}!`;

  return (
    <div className={styles.game}>
      <p className={pieces.progress}>
        Creature {index + 1} of {rounds.length}
      </p>
      {result ? (
        <Reveal
          key={round.creature.id}
          creature={round.creature}
          guessed={result === 'guessed'}
          nextLabel={last ? 'Finish' : 'Next Creature'}
          onNext={next}
        />
      ) : (
        <>
          <h2 ref={promptRef} tabIndex={-1} className={pieces.prompt}>
            {expert ? 'Which Creature is this? Use the clues.' : 'Who is this?'}
          </h2>
          <ul className={styles.clues} aria-label="Clues">
            {clues.map((clue) => (
              <li key={clue.kind}>
                <ClueCard clue={clue} expert={expert} />
              </li>
            ))}
          </ul>
          <p className={pieces.feedback} role="status">
            {feedback}
          </p>
          <ul className={pieces.choices} aria-label="Pick a Creature" data-count={options.length}>
            {options.map((option) => (
              <li key={option.id}>
                <CreatureChoice
                  creature={option}
                  withPicture={!expert}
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
