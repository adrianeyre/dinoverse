/**
 * Game rewards (PRD §8.6 "rewards on completion", R1b): pure functions over the saved progress.
 * There is no losing in Dinoverse games, so every finished game counts as a win.
 */
import type { Badge } from '../../data/schema';
import type { Progress } from '../../lib/storage/state';
import type { Rank } from '../collection/ranks';
import { awardBadges } from '../quiz/rewards';

export interface GameResult {
  /** The game's id in the registry, for example `fossil-dig`. */
  gameId: string;
}

export interface GameOutcome {
  /** How many times this game has now been finished, including this time. */
  wins: number;
  /** Badges earned just now. */
  badges: Badge[];
  /** The new Rank those Badges reached, if any (R2). */
  rankUp?: Rank;
}

export function applyGameResult(
  progress: Progress,
  result: GameResult,
  badges: Badge[],
  date: string,
): { progress: Progress; outcome: GameOutcome } {
  const wins = (progress.gameWins[result.gameId] ?? 0) + 1;
  const awarded = awardBadges(
    {
      ...progress,
      gamesWon: progress.gamesWon + 1,
      gameWins: { ...progress.gameWins, [result.gameId]: wins },
    },
    badges,
    date,
  );
  return {
    progress: awarded.progress,
    outcome: {
      wins,
      badges: awarded.badges,
      ...(awarded.rankUp && { rankUp: awarded.rankUp }),
    },
  };
}
