import { ArrowLeft, ArrowRight, Check, Lightbulb, PartyPopper, Star, X } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState, type PointerEvent } from 'react';
import { ReadAloudButton } from '../../../components/ReadAloudButton';
import { statements as allStatements } from '../../../data';
import type { Statement } from '../../../data/schema';
import { useReducedMotion } from '../../../hooks/useReducedMotion';
import { seededRandom } from '../../quiz/generate';
import type { GameProps } from '../types';
import {
  SWIPE_DISTANCE,
  dealStatements,
  feedbackLine,
  isRight,
  summaryLine,
  variantOf,
} from './logic';
import styles from './FactOrFib.module.css';

interface Props extends GameProps {
  /** The statements to deal from. Defaults to src/data/statements.json. */
  bank?: Statement[];
  seed?: number;
}

/**
 * Fact or Fib? (PRD §8.6 G6): one statement at a time. Swipe right or tap Fact if it is true,
 * swipe left or tap Fib if it is made up. The arrow keys work too.
 */
export function FactOrFib({ level, complete, bank = allStatements, seed }: Props) {
  const [deck] = useState(() =>
    dealStatements(bank, level, seededRandom(seed ?? Math.floor(Math.random() * 2 ** 31))),
  );
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<boolean | null>(null);
  const [score, setScore] = useState(0);
  const [dx, setDx] = useState(0);
  const press = useRef<{ x: number } | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const statementRef = useRef<HTMLParagraphElement>(null);
  const reducedMotion = useReducedMotion();

  const statement = deck[index];
  const last = index === deck.length - 1;

  const choose = (value: boolean) => {
    if (!statement || answer !== null) return;
    setAnswer(value);
    if (isRight(statement, value)) setScore((n) => n + 1);
  };

  const next = () => {
    if (last) {
      complete({ summary: summaryLine(score, deck.length, level) });
      return;
    }
    setIndex((n) => n + 1);
    setAnswer(null);
  };

  // After answering, move focus to the explanation; on a new card, to the statement.
  useEffect(() => {
    if (answer !== null) resultRef.current?.focus();
  }, [answer]);
  useEffect(() => {
    if (index > 0) statementRef.current?.focus();
  }, [index]);

  // Arrow keys: right for Fact, left for Fib. Ignored while the game is paused (inert).
  const onArrow = useEffectEvent((fact: boolean) => choose(fact));
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea'))
        return;
      if (!rootRef.current || rootRef.current.closest('[inert]')) return;
      event.preventDefault();
      onArrow(event.key === 'ArrowRight');
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  if (!statement) return <p>There are no statements to play with yet.</p>;
  const words = variantOf(statement, level);
  const answered = answer !== null;

  const swipe = {
    onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
      if (answered || event.button !== 0) return;
      // Let buttons on the card (read aloud) take their own clicks.
      if (event.target instanceof Element && event.target.closest('button')) return;
      event.currentTarget.setPointerCapture?.(event.pointerId);
      press.current = { x: event.clientX };
    },
    onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
      if (press.current) setDx(event.clientX - press.current.x);
    },
    onPointerUp: (event: PointerEvent<HTMLDivElement>) => {
      const start = press.current;
      press.current = null;
      setDx(0);
      if (!start) return;
      const moved = event.clientX - start.x;
      if (Math.abs(moved) >= SWIPE_DISTANCE) choose(moved > 0);
    },
    onPointerCancel: () => {
      press.current = null;
      setDx(0);
    },
  };

  const leaning = dx >= SWIPE_DISTANCE / 2 ? 'fact' : dx <= -SWIPE_DISTANCE / 2 ? 'fib' : null;

  return (
    <div className={styles.game} ref={rootRef}>
      <p className={styles.progress}>
        {level === 'easy' ? 'Card' : 'Statement'} {index + 1} of {deck.length}
        <span className={styles.score}>
          <Star aria-hidden="true" focusable="false" strokeWidth={2.25} size={18} />
          {score} right
        </span>
      </p>

      <div
        className={`${styles.card} ${leaning ? styles[leaning] : ''} ${answered ? styles.answered : ''}`}
        style={{
          transform: dx
            ? `translateX(${dx}px)${reducedMotion ? '' : ` rotate(${dx / 25}deg)`}`
            : undefined,
          transition: dx ? 'none' : undefined,
        }}
        {...swipe}
      >
        <p className={styles.swipeHint} aria-hidden="true">
          <span>
            <ArrowLeft aria-hidden="true" focusable="false" strokeWidth={2.25} size={18} />
            Fib
          </span>
          <span>
            Fact
            <ArrowRight aria-hidden="true" focusable="false" strokeWidth={2.25} size={18} />
          </span>
        </p>
        <p className={styles.statement} ref={statementRef} tabIndex={-1}>
          {words.text}
        </p>
        <ReadAloudButton text={words.text} label="Read it to me" />
      </div>

      {!answered ? (
        <>
          <div className={styles.choices}>
            <button type="button" className={styles.fib} onClick={() => choose(false)}>
              <X aria-hidden="true" focusable="false" strokeWidth={2.25} size={20} />
              Fib
            </button>
            <button type="button" className={styles.fact} onClick={() => choose(true)}>
              <Check aria-hidden="true" focusable="false" strokeWidth={2.25} size={20} />
              Fact
            </button>
          </div>
          <p className={styles.keys}>
            {level === 'easy'
              ? 'Swipe the card, or tap a button.'
              : 'Swipe the card right for Fact or left for Fib, tap a button, or press the ← and → arrow keys.'}
          </p>
        </>
      ) : (
        <div className={styles.result} ref={resultRef} tabIndex={-1} role="status">
          <p className={styles.feedback}>
            {isRight(statement, answer) ? (
              <PartyPopper aria-hidden="true" focusable="false" strokeWidth={2.25} size={24} />
            ) : (
              <Lightbulb aria-hidden="true" focusable="false" strokeWidth={2.25} size={24} />
            )}
            <span>{feedbackLine(statement, answer)}</span>
          </p>
          <p className={styles.explanation}>{words.explanation}</p>
          <div className={styles.actions}>
            <ReadAloudButton
              text={`${feedbackLine(statement, answer)} ${words.explanation}`}
              label="Read the answer"
            />
            <button type="button" onClick={next}>
              {last ? 'See how I did' : level === 'easy' ? 'Next card' : 'Next statement'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function FactOrFibGame(props: GameProps) {
  return <FactOrFib {...props} />;
}
