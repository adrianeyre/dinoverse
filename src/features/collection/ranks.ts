/**
 * Ranks (PRD R2): explorer titles earned by collecting Badges. Pure, so it is easy to test.
 */

export interface Rank {
  id: string;
  name: string;
  icon: string;
  /** Badges needed to reach this Rank. */
  badges: number;
}

/** In order, from the first Rank to the last. */
export const RANKS: readonly Rank[] = [
  { id: 'junior-digger', name: 'Junior Digger', icon: '⛏️', badges: 0 },
  { id: 'fossil-hunter', name: 'Fossil Hunter', icon: '🦴', badges: 2 },
  { id: 'dino-detective', name: 'Dino Detective', icon: '🔍', badges: 5 },
  { id: 'professor-rex', name: 'Professor Rex', icon: '🎓', badges: 9 },
];

/** The Rank for a number of Badges. */
export function rankFor(badgeCount: number): Rank {
  let rank = RANKS[0]!;
  for (const candidate of RANKS) if (badgeCount >= candidate.badges) rank = candidate;
  return rank;
}

export interface RankProgress {
  rank: Rank;
  /** The next Rank, or undefined at the top. */
  next?: Rank;
  /** Badges still needed for the next Rank (0 at the top). */
  toGo: number;
  /** How far from this Rank to the next one, 0 to 1 (1 at the top). */
  fraction: number;
}

export function rankProgress(badgeCount: number): RankProgress {
  const rank = rankFor(badgeCount);
  const next = RANKS[RANKS.indexOf(rank) + 1];
  if (!next) return { rank, toGo: 0, fraction: 1 };
  return {
    rank,
    next,
    toGo: next.badges - badgeCount,
    fraction: (badgeCount - rank.badges) / (next.badges - rank.badges),
  };
}

/** The new Rank reached by going from `before` to `after` Badges, if any. */
export function rankUp(before: number, after: number): Rank | undefined {
  const from = rankFor(before);
  const to = rankFor(after);
  return to.id === from.id ? undefined : to;
}
