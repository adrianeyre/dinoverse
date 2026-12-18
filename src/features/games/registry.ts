/**
 * Every game in the Games hub (PRD §8.6, §11.1). Each game's code is loaded only when it is
 * played, so the hub and the rest of the site stay light. The words live in catalogue.ts.
 */
import { lazy } from 'react';
import { GAME_DETAILS } from './catalogue';
import type { GameInfo } from './types';

const COMPONENTS: Record<string, GameInfo['Component']> = {
  'fossil-dig': lazy(() => import('./fossil-dig/FossilDigGame')),
  'build-a-dinosaur': lazy(() => import('./build-a-dinosaur/BuildADinosaurGame')),
  'guess-the-dino': lazy(() => import('./guess-the-dino/GuessTheDinoGame')),
  'diet-sorting': lazy(() => import('./diet-sorting/DietSortingGame')),
  'memory-match': lazy(() => import('./memory-match/MemoryMatchGame')),
  'fact-or-fib': lazy(() => import('./fact-or-fib/FactOrFibGame')),
  'top-trumps': lazy(() => import('./top-trumps/TopTrumpsGame')),
  'footprint-tracker': lazy(() => import('./footprint-tracker/FootprintTrackerGame')),
};

export const GAMES: GameInfo[] = GAME_DETAILS.map((game) => {
  const Component = COMPONENTS[game.id];
  if (!Component) throw new Error(`No code for the game "${game.id}"`);
  return { ...game, Component };
});

export const getGame = (id: string | undefined) => GAMES.find((game) => game.id === id);
