/**
 * Fact or Fib? rules (PRD §8.6 G6). Statements live in src/data/statements.json, each with Easy
 * and Expert wording.
 */
import type { Statement } from '../../../data/schema';
import type { Level } from '../../../lib/storage/state';
import { shuffle, type Random } from '../../quiz/generate';

export const DECK_SIZE: Record<Level, number> = { easy: 5, expert: 8 };

/** How far (px) a card must be swiped to count as an answer. */
export const SWIPE_DISTANCE = 80;

/**
 * The statements for one game: Easy 5, Expert 8, with facts and fibs as close to half and half
 * as the bank allows, in a random order.
 */
export function dealStatements(all: Statement[], level: Level, random: Random): Statement[] {
  const size = Math.min(DECK_SIZE[level], all.length);
  const facts = shuffle(
    all.filter((statement) => statement.fact),
    random,
  );
  const fibs = shuffle(
    all.filter((statement) => !statement.fact),
    random,
  );
  const half = Math.floor(size / 2);
  // With an odd deck, a coin toss decides whether there is one more fact or one more fib.
  let factCount = Math.min(facts.length, random() < 0.5 ? half : size - half);
  const fibCount = Math.min(fibs.length, size - factCount);
  factCount = Math.min(facts.length, size - fibCount);
  return shuffle([...facts.slice(0, factCount), ...fibs.slice(0, fibCount)], random);
}

export const variantOf = (statement: Statement, level: Level) => statement[level];

/** `answer` is true when the child says "fact". */
export const isRight = (statement: Statement, answer: boolean) => statement.fact === answer;

/** A short, kind line shown above the explanation. Never says "wrong". */
export function feedbackLine(statement: Statement, answer: boolean): string {
  if (isRight(statement, answer)) {
    return statement.fact ? 'Yes! That is a fact.' : 'Well spotted! That is a fib.';
  }
  return statement.fact ? 'Not quite: that one is a fact.' : 'Not quite: that one is a fib.';
}

/** The kind summary passed to the celebration. */
export function summaryLine(score: number, total: number, level: Level): string {
  if (score === total) {
    return level === 'easy'
      ? `You got all ${total} right. Super spotting!`
      : `You spotted all ${total} facts and fibs. Brilliant detective work!`;
  }
  return level === 'easy'
    ? `You got ${score} out of ${total} right, and learned something new!`
    : `You got ${score} out of ${total} right. Every fib you checked taught you a real fact!`;
}
