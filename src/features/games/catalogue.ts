/**
 * Every game in the Games hub (PRD §8.6, §11.1): name, words and picture. registry.ts adds each
 * game's code. This file has no React, so the build's prerendering (scripts/seo.ts) can read it.
 */
import type { GameInfo } from './types';

/** A game's details without its code, so the build can read them in Node (scripts/seo.ts). */
export type GameDetails = Omit<GameInfo, 'Component'>;

export const GAME_DETAILS: GameDetails[] = [
  {
    id: 'fossil-dig',
    name: 'Fossil Dig',
    tagline: 'Brush away the dirt and build the skeleton.',
    intro:
      'Brush away the dirt to find the buried bones. Then put the bones together like a jigsaw to find out which Creature it was.',
    picture: '🦴',
    priority: 'P0',
  },
  {
    id: 'build-a-dinosaur',
    name: 'Build a Dinosaur',
    tagline: 'Put the right bones in the right places.',
    intro:
      'Here is a skeleton with some bones missing. Drag each bone to its empty space, or tap a bone and then tap its space.',
    picture: '🏗️',
    priority: 'P1',
  },
  {
    id: 'guess-the-dino',
    name: 'Guess the Dino',
    tagline: 'Who made this shadow or footprint?',
    intro:
      'Look at the clue and guess which Creature it is. If you are not sure, have another go and the clues will get easier.',
    picture: '🕵️',
    priority: 'P1',
  },
  {
    id: 'diet-sorting',
    name: 'Diet Sorting',
    tagline: 'Plant-eater, meat-eater or both?',
    intro:
      'Sort each Creature by what it ate. Look at its teeth for a clue, then drag it to the right basket, or tap it and then tap the basket.',
    picture: '🥩',
    priority: 'P1',
  },
  {
    id: 'memory-match',
    name: 'Memory Match',
    tagline: 'Find the matching pairs.',
    intro:
      'Turn over two cards at a time. Find each Creature and its matching name or footprint. Keep going until every pair is found.',
    picture: '🃏',
    priority: 'P1',
  },
  {
    id: 'fact-or-fib',
    name: 'Fact or Fib?',
    tagline: 'Is it true, or is it a fib?',
    intro:
      'Read each sentence. Is it a fact or a fib? Swipe right or tap Fact if it is true. Swipe left or tap Fib if it is made up.',
    picture: '🤔',
    priority: 'P1',
  },
  {
    id: 'top-trumps',
    name: 'Dino Top Trumps',
    tagline: 'Pick a stat and beat the computer.',
    intro:
      'You and the computer each get a Creature card. Pick the stat you think is biggest: speed, weight, bite force or length. The bigger number wins the round.',
    picture: '🏆',
    priority: 'P1',
  },
  {
    id: 'footprint-tracker',
    name: 'Footprint Tracker',
    tagline: 'Follow the tracks to their maker.',
    intro:
      'Some Creatures left their footprints in the mud. Look at each track and pick the Creature that made it.',
    picture: '👣',
    priority: 'P2',
  },
];
