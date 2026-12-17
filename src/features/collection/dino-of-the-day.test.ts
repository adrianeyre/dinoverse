import { describe, expect, it } from 'vitest';
import { dinoOfTheDay, hashString, localDateKey } from './dino-of-the-day';

const roster = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((id) => ({ id }));

describe('localDateKey', () => {
  it('uses the local calendar date', () => {
    expect(localDateKey(new Date(2026, 11, 14, 23, 59))).toBe('2026-12-14');
    expect(localDateKey(new Date(2027, 0, 5, 0, 1))).toBe('2027-01-05');
  });
});

describe('dinoOfTheDay', () => {
  it('picks the same Creature all day', () => {
    const morning = dinoOfTheDay(roster, new Date(2026, 11, 14, 7, 0));
    const night = dinoOfTheDay(roster, new Date(2026, 11, 14, 22, 30));
    expect(morning).toBeDefined();
    expect(night).toBe(morning);
  });

  it('does not depend on the order of the roster', () => {
    const date = new Date(2026, 11, 14);
    expect(dinoOfTheDay([...roster].reverse(), date)?.id).toBe(dinoOfTheDay(roster, date)?.id);
  });

  it('changes from day to day and reaches many Creatures over a month', () => {
    const picks = new Set<string>();
    for (let day = 1; day <= 31; day++) {
      picks.add(dinoOfTheDay(roster, new Date(2026, 0, day))!.id);
    }
    expect(picks.size).toBeGreaterThan(3);
  });

  it('always picks from the roster, and copes with one or no Creatures', () => {
    expect(roster).toContain(dinoOfTheDay(roster, new Date(2026, 5, 1)));
    expect(dinoOfTheDay([{ id: 'only' }])?.id).toBe('only');
    expect(dinoOfTheDay([])).toBeUndefined();
  });

  it('hashes strings stably', () => {
    expect(hashString('2026-12-14')).toBe(hashString('2026-12-14'));
    expect(hashString('2026-12-14')).not.toBe(hashString('2026-12-15'));
  });
});
