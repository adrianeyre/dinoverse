/**
 * The forgiving daily streak (PRD R4): pure functions over `progress.streak`, so the rules are
 * easy to test. A missed day never takes away `best` or `daysVisited`; the run simply starts
 * again with a kind word.
 */
import type { Streak } from '../../lib/storage/state';

/**
 * What a visit did to the streak:
 * - `first`: the very first visit.
 * - `same-day`: already counted today, nothing changes.
 * - `continued`: the day after the last visit, so the run grows.
 * - `restarted`: one or more days were missed, so a new run starts at 1.
 * - `clock-back`: today is before the last visit (a changed clock), nothing changes.
 */
export type VisitStatus = 'first' | 'same-day' | 'continued' | 'restarted' | 'clock-back';

/** Whole days from one local YYYY-MM-DD date to another (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  const toUtc = (iso: string) => {
    const [year, month, day] = iso.split('-').map(Number);
    return Date.UTC(year!, month! - 1, day!);
  };
  return Math.round((toUtc(to) - toUtc(from)) / 86_400_000);
}

/** The streak after a visit on `date` (a local YYYY-MM-DD date). */
export function recordVisit(streak: Streak, date: string): { streak: Streak; status: VisitStatus } {
  if (streak.lastVisit === null) {
    return {
      streak: {
        current: 1,
        best: Math.max(streak.best, 1),
        daysVisited: streak.daysVisited + 1,
        lastVisit: date,
      },
      status: 'first',
    };
  }
  const gap = daysBetween(streak.lastVisit, date);
  if (gap === 0) return { streak, status: 'same-day' };
  if (gap < 0) return { streak, status: 'clock-back' };
  const current = gap === 1 ? streak.current + 1 : 1;
  return {
    streak: {
      current,
      best: Math.max(streak.best, current),
      daysVisited: streak.daysVisited + 1,
      lastVisit: date,
    },
    status: gap === 1 ? 'continued' : 'restarted',
  };
}

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

/**
 * A kind line about the streak, worked out from saved state alone. It never mentions a missed
 * day: a new run is a fresh start.
 */
export function streakMessage(streak: Streak, level: 'easy' | 'expert'): string {
  if (streak.current === 0) {
    return level === 'easy'
      ? 'Come back tomorrow to start a streak!'
      : 'Visit on days in a row to grow your streak.';
  }
  if (streak.current === 1) {
    if (streak.best > 1) {
      return level === 'easy'
        ? `Hello again! A new streak starts today. Your best is ${days(streak.best)}.`
        : `Welcome back! A fresh streak starts today. Your best ever is ${days(streak.best)} in a row.`;
    }
    return level === 'easy'
      ? 'Day 1 of your streak! See you tomorrow.'
      : 'Day 1 of your streak! Come back tomorrow to make it 2.';
  }
  const best = streak.current >= streak.best ? ' That is your best ever!' : '';
  return level === 'easy'
    ? `${days(streak.current)} in a row! Well done!${best}`
    : `You have visited ${days(streak.current)} in a row. Brilliant exploring!${best}`;
}
