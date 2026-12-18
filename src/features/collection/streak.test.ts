import { describe, expect, it } from 'vitest';
import { defaultStreak, type Streak } from '../../lib/storage/state';
import { daysBetween, recordVisit, streakMessage } from './streak';

const visitAll = (dates: string[], start: Streak = { ...defaultStreak }) =>
  dates.reduce((streak, date) => recordVisit(streak, date).streak, start);

describe('daysBetween', () => {
  it('counts calendar days, across months, years and clock changes', () => {
    expect(daysBetween('2026-12-14', '2026-12-15')).toBe(1);
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2); // UK clocks go forward on the 29th.
    expect(daysBetween('2026-12-15', '2026-12-14')).toBe(-1);
  });
});

describe('recordVisit (R4)', () => {
  it('starts a streak on the first visit', () => {
    expect(recordVisit({ ...defaultStreak }, '2026-12-14')).toEqual({
      streak: { current: 1, best: 1, daysVisited: 1, lastVisit: '2026-12-14' },
      status: 'first',
    });
  });

  it('grows on consecutive days and does not change on the same day', () => {
    const one = recordVisit({ ...defaultStreak }, '2026-12-14').streak;
    const same = recordVisit(one, '2026-12-14');
    expect(same.status).toBe('same-day');
    expect(same.streak).toBe(one);
    const two = recordVisit(one, '2026-12-15');
    expect(two.status).toBe('continued');
    expect(two.streak).toEqual({ current: 2, best: 2, daysVisited: 2, lastVisit: '2026-12-15' });
  });

  it('restarts at 1 after a missed day, keeping the best and days visited', () => {
    const three = visitAll(['2026-12-01', '2026-12-02', '2026-12-03']);
    const back = recordVisit(three, '2026-12-06');
    expect(back.status).toBe('restarted');
    expect(back.streak).toEqual({ current: 1, best: 3, daysVisited: 4, lastVisit: '2026-12-06' });
  });

  it('ignores a clock that has gone backwards', () => {
    const two = visitAll(['2026-12-14', '2026-12-15']);
    const result = recordVisit(two, '2026-12-10');
    expect(result.status).toBe('clock-back');
    expect(result.streak).toBe(two);
    // Back to the right date the next day, the run carries on.
    expect(recordVisit(two, '2026-12-16').streak.current).toBe(3);
  });

  it('keeps an older best when a new run is shorter', () => {
    const streak = visitAll(['2026-12-10'], {
      current: 0,
      best: 9,
      daysVisited: 20,
      lastVisit: null,
    });
    expect(streak).toEqual({ current: 1, best: 9, daysVisited: 21, lastVisit: '2026-12-10' });
  });
});

describe('streakMessage', () => {
  const kind = (streak: Streak) => [streakMessage(streak, 'easy'), streakMessage(streak, 'expert')];

  it('never shames a missed day', () => {
    const messages = [
      ...kind({ current: 0, best: 0, daysVisited: 0, lastVisit: null }),
      ...kind({ current: 1, best: 1, daysVisited: 1, lastVisit: '2026-12-14' }),
      ...kind({ current: 1, best: 6, daysVisited: 9, lastVisit: '2026-12-14' }),
      ...kind({ current: 4, best: 6, daysVisited: 9, lastVisit: '2026-12-14' }),
    ];
    for (const message of messages) {
      expect(message).not.toMatch(/miss|lost|broke|forgot|fail|sad|only/i);
    }
  });

  it('welcomes a new run kindly and celebrates a growing one', () => {
    expect(streakMessage({ current: 1, best: 6, daysVisited: 9, lastVisit: null }, 'easy')).toBe(
      'Hello again! A new streak starts today. Your best is 6 days.',
    );
    expect(streakMessage({ current: 3, best: 3, daysVisited: 3, lastVisit: null }, 'easy')).toBe(
      '3 days in a row! Well done! That is your best ever!',
    );
  });
});
