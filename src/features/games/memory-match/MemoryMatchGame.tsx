/**
 * Memory Match (PRD §8.6 G5): turn over two cards at a time to find each Creature's picture and
 * its matching name or footprint. There is no penalty for a miss.
 */
import { PartyPopper } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ReadAloudButton } from '../../../components/ReadAloudButton';
import { assetUrl, getCreature } from '../../../data';
import { cardImage } from '../../../data/derived';
import type { Creature } from '../../../data/schema';
import { seededRandom, shortName, type Random } from '../../quiz/generate';
import pieces from '../footprints/GamePieces.module.css';
import type { GameProps } from '../types';
import {
  allFound,
  buildDeck,
  flipCard,
  hideOpen,
  initialMatchState,
  isFaceUp,
  type Card,
} from './deck';
import styles from './MemoryMatch.module.css';
import { useBoardFit } from './useBoardFit';

/** How long an unmatched pair stays face up before turning back (a tap turns it sooner). */
const HIDE_AFTER_MS = 2000;

const creatureOf = (card: Card) => getCreature(card.creatureId) as Creature;

/** The short line shown above the board; the full sentence goes to screen readers. */
function shortFeedback(event: 'start' | 'flipped' | 'match' | 'miss', name: string, left: number) {
  switch (event) {
    case 'start':
      return 'Turn over two cards.';
    case 'flipped':
      return 'Now find its partner.';
    case 'miss':
      return 'Not a pair. Try again!';
    case 'match':
      return left === 0 ? 'All pairs found!' : `A pair! ${name}`;
  }
}

/** What a face-up card shows, in words, for screen readers and read-aloud. */
function describe(card: Card, matched: boolean): string {
  const creature = creatureOf(card);
  const name = shortName(creature);
  switch (card.face) {
    case 'picture':
      return `a picture of ${name}`;
    case 'name':
      return `the name ${name}`;
    case 'footprint':
      return matched ? `the footprint of ${name}` : `a footprint. ${creature.footprint?.alt ?? ''}`;
  }
}

/** Letters in the name's longest word, so the name can shrink to fit the card on one line. */
const longestWord = (creature: Creature) =>
  Math.max(
    ...shortName(creature)
      .split(/\s+/)
      .map((word) => word.length),
  );

function CardFace({ card }: { card: Card }) {
  const creature = creatureOf(card);
  switch (card.face) {
    case 'picture':
      return (
        <img
          src={assetUrl(cardImage(creature))}
          alt=""
          className={styles.picture}
          draggable={false}
        />
      );
    case 'name':
      return (
        <span className={styles.name} style={{ '--chars': longestWord(creature) } as CSSProperties}>
          {shortName(creature)}
        </span>
      );
    case 'footprint':
      return creature.footprint ? (
        <img
          src={assetUrl(creature.footprint.file)}
          alt=""
          className={`${pieces.footprint} ${styles.print}`}
          draggable={false}
        />
      ) : null;
  }
}

export default function MemoryMatchGame({
  level,
  complete,
  random,
}: GameProps & { random?: Random }) {
  const [deck] = useState(() => buildDeck(level, random ?? seededRandom(Date.now())));
  const [state, setState] = useState(initialMatchState);
  const [message, setMessage] = useState('');
  const [feedback, setFeedback] = useState(() => shortFeedback('start', '', 0));
  const gridRef = useRef<HTMLUListElement>(null);
  const finishRef = useRef<HTMLButtonElement>(null);
  const finished = useRef(false);
  const done = allFound(state, deck);
  const pairs = deck.length / 2;
  const size = useBoardFit(gridRef, deck.length);

  // An unmatched pair turns back by itself after a moment.
  const waiting = state.open.length === 2;
  useEffect(() => {
    if (!waiting) return;
    const timer = window.setTimeout(() => setState((current) => hideOpen(current)), HIDE_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [waiting]);

  // The Finish button takes the place of the feedback line, so focusing it must not scroll.
  useEffect(() => {
    if (done) finishRef.current?.focus({ preventScroll: true });
  }, [done]);

  const flip = (card: Card, position: number) => {
    const { state: next, event } = flipCard(state, deck, card.id);
    if (event === 'ignored') return;
    setState(next);
    const seen = `Card ${position}: ${describe(card, event === 'match')}.`;
    const name = shortName(creatureOf(card));
    const left = pairs - next.matched.length;
    setFeedback(shortFeedback(event, name, left));
    if (event === 'match') {
      setMessage(
        left === 0
          ? `${seen} A pair! You found ${name}. That was the last pair!`
          : `${seen} A pair! You found ${name}. ${left} to go.`,
      );
    } else if (event === 'miss') {
      setMessage(`${seen} Not a pair this time. Try to remember where they are.`);
    } else {
      setMessage(seen);
    }
  };

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    complete({
      summary:
        level === 'expert'
          ? `You found all ${pairs} pairs in ${state.tries} tries.`
          : `You found all ${pairs} pairs!`,
    });
  };

  const fitted = size
    ? ({
        '--board-width': `${size.width}px`,
        '--cols': size.cols,
        '--card': `${size.card}px`,
        '--board-max-height': size.maxHeight ? `${size.maxHeight}px` : undefined,
      } as CSSProperties)
    : undefined;

  return (
    <div className={styles.game} style={fitted} data-fitted={Boolean(size)} data-level={level}>
      {/* One fixed-height line: it never grows, so the board below it never moves. */}
      <div className={styles.status}>
        <p className={`${pieces.progress} ${styles.progress}`}>
          Pairs found: {state.matched.length} of {pairs}
        </p>
        {done ? (
          <button type="button" ref={finishRef} className={styles.finish} onClick={finish}>
            <PartyPopper aria-hidden="true" focusable="false" strokeWidth={2.25} size={20} />
            <span className={styles.finishLead}>You found them all!</span> Finish
          </button>
        ) : (
          <p className={styles.feedback} aria-hidden="true">
            {feedback}
          </p>
        )}
      </div>
      {/* The full sentence for screen readers, out of the layout. */}
      <p className="visually-hidden" role="status" aria-live="polite">
        {message}
      </p>
      <ul
        ref={gridRef}
        className={styles.grid}
        data-scrolls={Boolean(size?.maxHeight)}
        aria-label="Cards"
      >
        {deck.map((card, i) => {
          const position = i + 1;
          const up = isFaceUp(state, card);
          const matched = state.matched.includes(card.creatureId);
          const label = up
            ? `Card ${position}: ${describe(card, matched)}${matched ? ', matched' : ''}`
            : `Card ${position}, face down`;
          return (
            <li key={card.id} className={styles.cell}>
              <button
                type="button"
                className={styles.card}
                data-face-up={up}
                data-matched={matched}
                aria-label={label}
                aria-disabled={matched || undefined}
                onClick={() => flip(card, position)}
              >
                {/* Both faces share one box and the card turns with a transform only. */}
                <span className={styles.inner} aria-hidden="true">
                  <span className={`${styles.face} ${styles.back}`}>
                    <span className={styles.backArt}>🦕</span>
                  </span>
                  <span className={`${styles.face} ${styles.front}`}>
                    <CardFace card={card} />
                  </span>
                </span>
              </button>
              {up && (
                <div className={styles.speaker}>
                  <ReadAloudButton
                    compact
                    text={
                      card.face === 'footprint' && !matched
                        ? (creatureOf(card).footprint?.alt ?? 'A footprint')
                        : creatureOf(card).name
                    }
                    ariaLabel={`Read card ${position} aloud`}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
