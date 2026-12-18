/**
 * Quiz scores, stars, personal bests (PRD Q7) and quiz rewards (Q8): pure functions over the
 * saved progress, so the rules are easy to test. The store applies them when a quiz finishes.
 */
import type { Badge } from '../../data/schema';
import type { Earned, Progress, QuizBest } from '../../lib/storage/state';
import { rankUp, type Rank } from '../collection/ranks';

export const BIG_QUIZ_ID = 'big';
export const miniQuizId = (creatureId: string) => `mini:${creatureId}`;

/** Every finished quiz earns at least one star: 3 for all right, 2 for most, 1 for trying. */
export function starsFor(score: number, total: number): 1 | 2 | 3 {
  if (total <= 0) return 1;
  const ratio = score / total;
  if (ratio >= 1) return 3;
  if (ratio >= 0.6) return 2;
  return 1;
}

const ratio = (best: Pick<QuizBest, 'score' | 'total'>) =>
  best.total > 0 ? best.score / best.total : 0;

export interface QuizResult {
  quizId: string;
  score: number;
  total: number;
  /** Set for a Mini quiz, so finishing it can earn the Creature's Sticker. */
  creatureId?: string;
}

export interface QuizOutcome {
  stars: 1 | 2 | 3;
  best: QuizBest;
  previousBest?: QuizBest;
  /** True when this run beat an earlier personal best. */
  beatBest: boolean;
  /** Creature ids whose Sticker was earned just now. */
  stickers: string[];
  /** Badges earned just now. */
  badges: Badge[];
  /** The new Rank those Badges reached, if any (R2). */
  rankUp?: Rank;
}

/** The count a Badge rule measures, or undefined for an unknown rule. */
function ruleCount(rule: Badge['rule']['type'], progress: Progress): number | undefined {
  switch (rule) {
    case 'quizzes-completed':
      return progress.quizzesCompleted;
    case 'stickers-collected':
      return progress.stickers.length;
    case 'creatures-met':
      return progress.creaturesMet.length;
    case 'games-won':
      return progress.gamesWon;
    case 'streak-days':
      // The best run, so a missed day never takes a streak Badge out of reach (R4).
      return progress.streak.best;
    case 'volcanoes-saved':
      // Counted when a Volcano is saved. Deleting Volcanoes never takes the Badge away, because
      // earned Badges are never removed.
      return progress.volcanoes.length;
    default:
      return undefined;
  }
}

/** Badges whose rule is now met and that have not been earned before. */
export function newlyEarnedBadges(progress: Progress, badges: Badge[]): Badge[] {
  const earned = new Set(progress.badges.map((badge) => badge.id));
  return badges.filter((badge) => {
    if (earned.has(badge.id)) return false;
    const count = ruleCount(badge.rule.type, progress);
    return count !== undefined && count >= badge.rule.count;
  });
}

/**
 * Awards every Badge whose rule is now met, dated `date`, and says whether that reached a new
 * Rank (R1b, R2). Shared by quizzes, games and daily visits.
 */
export function awardBadges(
  progress: Progress,
  badges: Badge[],
  date: string,
): { progress: Progress; badges: Badge[]; rankUp?: Rank } {
  const earned = newlyEarnedBadges(progress, badges);
  if (earned.length === 0) return { progress, badges: [] };
  const before = progress.badges.length;
  const next = {
    ...progress,
    badges: [...progress.badges, ...earned.map((badge) => ({ id: badge.id, earned: date }))],
  };
  return { progress: next, badges: earned, rankUp: rankUp(before, next.badges.length) };
}

/** Today's local date as YYYY-MM-DD. */
export function today(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function applyQuizResult(
  progress: Progress,
  result: QuizResult,
  badges: Badge[],
  date: string,
): { progress: Progress; outcome: QuizOutcome } {
  const stars = starsFor(result.score, result.total);
  const run: QuizBest = { score: result.score, total: result.total, stars };
  const previousBest = progress.quizBests[result.quizId];
  const beatBest = previousBest !== undefined && ratio(run) > ratio(previousBest);
  const best = previousBest === undefined || beatBest ? run : previousBest;

  const stickers: string[] = [];
  const { creatureId } = result;
  if (
    creatureId &&
    progress.creaturesMet.includes(creatureId) &&
    !progress.stickers.some((sticker) => sticker.id === creatureId)
  ) {
    stickers.push(creatureId);
  }

  const awarded = awardBadges(
    {
      ...progress,
      quizzesCompleted: progress.quizzesCompleted + 1,
      quizBests: { ...progress.quizBests, [result.quizId]: best },
      stickers: [...progress.stickers, ...stickers.map((id): Earned => ({ id, earned: date }))],
    },
    badges,
    date,
  );

  return {
    progress: awarded.progress,
    outcome: {
      stars,
      best,
      previousBest,
      beatBest,
      stickers,
      badges: awarded.badges,
      ...(awarded.rankUp && { rankUp: awarded.rankUp }),
    },
  };
}
