import type { ComponentType, LazyExoticComponent, ReactNode } from 'react';
import type { Level } from '../../lib/storage/state';

/** What the shared game shell passes to every game (PRD §8.6 "All games"). */
export interface GameProps {
  /** The child's Level. Easy games are smaller and simpler. */
  level: Level;
  /**
   * Call once when the game is finished. The shell then shows the celebration and awards any
   * Badge. `summary` is a short sentence about the game, for example "You found all 6 bones!".
   * `extra` is shown under the celebration, for example a link to the Creature's page.
   */
  complete: (result?: { summary?: string; extra?: ReactNode }) => void;
}

export interface GameInfo {
  /** Used in the URL (`/games/<id>`) and in saved game wins. */
  id: string;
  name: string;
  /** One line for the hub card. */
  tagline: string;
  /** How to play, shown and read aloud before the game starts. */
  intro: string;
  /** Emoji for the big picture on the hub card and intro. Decorative only. */
  picture: string;
  priority: 'P0' | 'P1' | 'P2';
  /** The game itself, loaded only when it is played. */
  Component: LazyExoticComponent<ComponentType<GameProps>>;
}
