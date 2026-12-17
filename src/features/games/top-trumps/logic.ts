/**
 * Dino Top Trumps rules (PRD §8.6 G8). Every value comes from a Creature's `size` and `stats`.
 * Speed, weight and bite force are scientists' estimates, so they are marked as estimates
 * (§4, §9.3).
 */
import { honestyLabels } from '../../../data/derived';
import type { Creature } from '../../../data/schema';
import type { Level } from '../../../lib/storage/state';
import { shuffle, type Random } from '../../quiz/generate';

export type StatId = 'speed' | 'weight' | 'biteForce' | 'length';

export interface Stat {
  id: StatId;
  label: Record<Level, string>;
  /** Explains the stat's term at Expert Level. */
  meaning: string;
  value: (creature: Creature) => number;
  /** True when the value is a scientists' estimate rather than a measurement. */
  estimate: boolean;
  /** Says how the Creature won on this stat: "was faster". */
  beats: string;
}

export const STATS: Stat[] = [
  {
    id: 'speed',
    label: { easy: 'Speed', expert: 'Top speed' },
    meaning: 'How fast it could go, in kilometres per hour (km/h).',
    value: (creature) => creature.stats.speedKph,
    estimate: true,
    beats: 'was faster',
  },
  {
    id: 'weight',
    label: { easy: 'Weight', expert: 'Weight' },
    meaning: 'How heavy it was, in kilograms (kg). 1,000 kg is 1 tonne.',
    value: (creature) => creature.size.weightKg,
    estimate: true,
    beats: 'was heavier',
  },
  {
    id: 'biteForce',
    label: { easy: 'Bite', expert: 'Bite force' },
    meaning:
      'How hard it could bite, as a score from 0 to 5. 5 is one of the strongest bites ever.',
    value: (creature) => creature.stats.biteForce,
    estimate: true,
    beats: 'had a stronger bite',
  },
  {
    id: 'length',
    label: { easy: 'Length', expert: 'Length' },
    meaning: 'How long it was from nose to tail, in metres (m).',
    value: (creature) => creature.size.lengthM,
    estimate: false,
    beats: 'was longer',
  },
];

export const getStat = (id: StatId) => STATS.find((stat) => stat.id === id)!;

export const ROUNDS: Record<Level, number> = { easy: 3, expert: 5 };

export type RoundResult = 'win' | 'lose' | 'draw';

/** Compares the child's Creature with the computer's on one stat. Bigger wins. */
export function compare(player: Creature, computer: Creature, stat: StatId): RoundResult {
  const { value } = getStat(stat);
  const a = value(player);
  const b = value(computer);
  if (a === b) return 'draw';
  return a > b ? 'win' : 'lose';
}

/** The cards for a match: a different pair of Creatures for each round. */
export function dealMatch(
  all: Creature[],
  rounds: number,
  random: Random,
): { player: Creature; computer: Creature }[] {
  if (all.length < 2) return [];
  let deck = shuffle(all, random);
  const pairs: { player: Creature; computer: Creature }[] = [];
  while (pairs.length < rounds) {
    if (deck.length < 2) deck = shuffle(all, random);
    const player = deck.shift()!;
    const computer = deck.shift()!;
    pairs.push({ player, computer });
  }
  return pairs;
}

const number = (value: number) => value.toLocaleString('en-GB');
const ELEPHANT_KG = 6000;
const BUS_M = 11;
const half = (value: number) => Math.round(value * 2) / 2;
const amount = (value: number) =>
  value % 1 === 0 ? number(value) : value < 1 ? 'half' : `${Math.floor(value)}½`;

/** A friendly comparison for Easy Level, for example "about as heavy as 2 elephants". */
export function comparison(stat: StatId, value: number): string {
  switch (stat) {
    case 'speed':
      if (value < 10) return 'about as fast as you walk';
      if (value < 20) return 'about as fast as a grown-up jogging';
      if (value < 35) return 'about as fast as a bike';
      return 'about as fast as the fastest runners';
    case 'weight': {
      if (value < 100) return 'lighter than a grown-up';
      if (value < ELEPHANT_KG / 2) return 'lighter than an elephant';
      const elephants = Math.max(1, half(value / ELEPHANT_KG));
      return elephants === 1
        ? 'about as heavy as an elephant'
        : `about as heavy as ${amount(elephants)} elephants`;
    }
    case 'biteForce':
      return [
        'no real bite',
        'a gentle nibble',
        'a firm bite',
        'a strong bite',
        'a very strong bite',
        'a bone-crushing bite',
      ][Math.max(0, Math.min(5, Math.round(value)))]!;
    case 'length': {
      if (value < 5) return 'shorter than a car';
      const ratio = value / BUS_M;
      if (ratio < 0.6) return 'about half a bus long';
      if (ratio < 0.9) return 'nearly as long as a bus';
      const buses = half(ratio);
      return buses === 1 ? 'about as long as a bus' : `about as long as ${amount(buses)} buses`;
    }
  }
}

/** The value shown on a card. Estimates start with "≈" (about). */
export function formatValue(stat: StatId, value: number, level: Level): string {
  const about = getStat(stat).estimate ? '≈ ' : '';
  switch (stat) {
    case 'speed':
      return `${about}${number(value)} km/h`;
    case 'weight':
      if (level === 'expert' && value >= 1000)
        return `${about}${number(value)} kg (${number(Math.round(value / 100) / 10)} tonnes)`;
      return `${about}${number(value)} kg`;
    case 'biteForce':
      return `${about}${value} out of 5`;
    case 'length':
      return `${number(value)} m`;
  }
}

/** Why a stat is an estimate, in the Honesty label wording (§9.3). */
export function estimateNote(stat: StatId, creature: Pick<Creature, 'confidence'>): string | null {
  switch (stat) {
    case 'speed': {
      const label = honestyLabels(creature).find((honesty) => honesty.topic === 'Speed');
      return label ? `${label.tag} ${label.text}` : null;
    }
    case 'weight':
      return 'Scientists think… it weighed about this much. Nobody can weigh a fossil, so they work it out from the size of its bones. It is an estimate.';
    case 'biteForce':
      return 'Scientists think… its bite was about this strong. They work it out from its skull, jaws and teeth, so it is an estimate.';
    case 'length':
      return null;
  }
}

const roundsWord = (n: number) => `${n} ${n === 1 ? 'round' : 'rounds'}`;

const nameOf = (creature: Pick<Creature, 'name' | 'nickname'>) =>
  creature.nickname ?? creature.name;

/** What the child sees after a round. Losing is gentle; draws are clear. */
export function roundMessage(
  result: RoundResult,
  stat: StatId,
  player: Creature,
  computer: Creature,
  level: Level,
): string {
  const { beats, label } = getStat(stat);
  const value = getStat(stat).value(player);
  switch (result) {
    case 'win':
      return `Your ${nameOf(player)} ${beats}. You win this round!`;
    case 'lose':
      return `The computer's ${nameOf(computer)} ${beats} this time. Good try!`;
    case 'draw':
      return `It's a draw! ${nameOf(player)} and ${nameOf(computer)} have the same ${label[level].toLowerCase()}: ${formatValue(stat, value, level).replace('≈ ', 'about ')}.`;
  }
}

/** The kind summary for the celebration. Winning and losing both finish happily. */
export function matchSummary(wins: number, losses: number, level: Level): string {
  if (wins > losses)
    return level === 'easy'
      ? `You won ${roundsWord(wins)} to ${losses}. Great picking!`
      : `You beat the computer ${roundsWord(wins)} to ${losses}. Brilliant stat picking!`;
  if (wins < losses)
    return level === 'easy'
      ? `The computer won ${roundsWord(losses)} to ${wins} this time, but you learned lots of Creature facts. Good game!`
      : `The computer won ${roundsWord(losses)} to ${wins} this time, but now you know lots more Creature stats. Good game!`;
  return `It was a draw, ${roundsWord(wins)} each. Good game!`;
}
