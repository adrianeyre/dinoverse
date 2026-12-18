import { describe, expect, it } from 'vitest';
import type { Badge } from '../../data/schema';
import { badges } from '../../data';
import { defaultSavedState, type Progress } from '../../lib/storage/state';
import { applyQuizResult, miniQuizId, newlyEarnedBadges, starsFor, today } from './rewards';

const fresh = (): Progress => defaultSavedState().progress;
const DAY = '2026-12-14';

describe('stars (Q7)', () => {
  it('awards 1 to 3 stars for every finished quiz', () => {
    expect(starsFor(3, 3)).toBe(3);
    expect(starsFor(10, 10)).toBe(3);
    expect(starsFor(2, 3)).toBe(2);
    expect(starsFor(6, 10)).toBe(2);
    expect(starsFor(1, 3)).toBe(1);
    expect(starsFor(0, 3)).toBe(1);
  });
});

describe('personal bests (Q7)', () => {
  it('stores the first score as the best without calling it "beaten"', () => {
    const { progress, outcome } = applyQuizResult(
      fresh(),
      { quizId: 'big', score: 5, total: 10 },
      [],
      DAY,
    );
    expect(progress.quizBests.big).toEqual({ score: 5, total: 10, stars: 1 });
    expect(outcome).toMatchObject({ stars: 1, beatBest: false, previousBest: undefined });
  });

  it('celebrates beating the best and keeps the best after a lower score', () => {
    let { progress } = applyQuizResult(fresh(), { quizId: 'big', score: 5, total: 10 }, [], DAY);
    const better = applyQuizResult(progress, { quizId: 'big', score: 8, total: 10 }, [], DAY);
    expect(better.outcome.beatBest).toBe(true);
    expect(better.outcome.previousBest).toEqual({ score: 5, total: 10, stars: 1 });
    progress = better.progress;
    expect(progress.quizBests.big).toEqual({ score: 8, total: 10, stars: 2 });
    const worse = applyQuizResult(progress, { quizId: 'big', score: 3, total: 10 }, [], DAY);
    expect(worse.outcome.beatBest).toBe(false);
    expect(worse.progress.quizBests.big).toEqual({ score: 8, total: 10, stars: 2 });
    expect(worse.outcome.stars).toBe(1);
  });
});

describe('Stickers (Q8)', () => {
  const rexQuiz = {
    quizId: miniQuizId('tyrannosaurus-rex'),
    score: 1,
    total: 3,
    creatureId: 'tyrannosaurus-rex',
  };

  it('earns a Creature’s Sticker once, only after visiting its page', () => {
    const notMet = applyQuizResult(fresh(), rexQuiz, [], DAY);
    expect(notMet.outcome.stickers).toEqual([]);
    expect(notMet.progress.stickers).toEqual([]);

    const met = { ...fresh(), creaturesMet: ['tyrannosaurus-rex'] };
    const first = applyQuizResult(met, rexQuiz, [], DAY);
    expect(first.outcome.stickers).toEqual(['tyrannosaurus-rex']);
    expect(first.progress.stickers).toEqual([{ id: 'tyrannosaurus-rex', earned: DAY }]);

    const again = applyQuizResult(first.progress, rexQuiz, [], '2026-12-15');
    expect(again.outcome.stickers).toEqual([]);
    expect(again.progress.stickers).toEqual([{ id: 'tyrannosaurus-rex', earned: DAY }]);
  });

  it('never earns a Sticker from the Big quiz', () => {
    const met = { ...fresh(), creaturesMet: ['tyrannosaurus-rex'] };
    const { outcome } = applyQuizResult(met, { quizId: 'big', score: 10, total: 10 }, [], DAY);
    expect(outcome.stickers).toEqual([]);
  });
});

describe('quiz Badges (Q8)', () => {
  const fiveQuizzes: Badge = {
    id: 'five',
    name: 'Five',
    icon: '5️⃣',
    description: 'Finish 5 quizzes.',
    rule: { type: 'quizzes-completed', count: 5 },
  };

  it('unlocks a milestone Badge once, with the date', () => {
    let progress = fresh();
    const earned: string[][] = [];
    for (let i = 0; i < 6; i++) {
      const result = applyQuizResult(
        progress,
        { quizId: 'big', score: 1, total: 3 },
        [fiveQuizzes],
        DAY,
      );
      progress = result.progress;
      earned.push(result.outcome.badges.map((badge) => badge.id));
    }
    expect(earned).toEqual([[], [], [], [], ['five'], []]);
    expect(progress.badges).toEqual([{ id: 'five', earned: DAY }]);
    expect(progress.quizzesCompleted).toBe(6);
  });

  it('uses the milestones in badges.json, such as "Finish 5 quizzes"', () => {
    expect(badges.some((b) => b.rule.type === 'quizzes-completed' && b.rule.count === 5)).toBe(
      true,
    );
    const progress = { ...fresh(), quizzesCompleted: 5, stickers: [{ id: 'x', earned: DAY }] };
    const ids = newlyEarnedBadges(progress, badges).map((badge) => badge.id);
    expect(ids).toEqual(expect.arrayContaining(['first-quiz', 'quiz-explorer', 'first-sticker']));
    // Rules quizzes cannot move (games, streaks) are never awarded here.
    expect(ids).not.toContain('three-day-explorer');
    expect(ids).not.toContain('first-game');
  });

  it('counts streak Badges from the best run, so a missed day keeps them in reach', () => {
    const progress = {
      ...fresh(),
      streak: { current: 1, best: 3, daysVisited: 5, lastVisit: DAY },
    };
    expect(newlyEarnedBadges(progress, badges).map((badge) => badge.id)).toEqual([
      'three-day-explorer',
    ]);
  });

  it('celebrates reaching a new Rank when a Badge tips the count (R2)', () => {
    // One Badge already earned; finishing a first quiz with a new Sticker earns two more.
    const progress: Progress = {
      ...fresh(),
      creaturesMet: ['tyrannosaurus-rex'],
      badges: [{ id: 'first-game', earned: DAY }],
    };
    const { outcome } = applyQuizResult(
      progress,
      {
        quizId: miniQuizId('tyrannosaurus-rex'),
        score: 3,
        total: 3,
        creatureId: 'tyrannosaurus-rex',
      },
      badges,
      DAY,
    );
    expect(outcome.badges.map((badge) => badge.id)).toEqual(['first-quiz', 'first-sticker']);
    expect(outcome.rankUp?.name).toBe('Fossil Hunter');

    const again = applyQuizResult(
      { ...progress, badges: [] },
      { quizId: 'big', score: 1, total: 3 },
      badges,
      DAY,
    );
    expect(again.outcome.rankUp).toBeUndefined();
  });

  it('every Badge in badges.json has an icon', () => {
    for (const badge of badges) expect(badge.icon.length).toBeGreaterThan(0);
  });

  it('dates rewards with the local day', () => {
    expect(today(new Date(2026, 11, 4, 23, 30))).toBe('2026-12-04');
  });
});
