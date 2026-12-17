/**
 * Parent gate state and challenges (PRD P3, §13). Passing unlocks gated areas for this visit
 * only: the flag lives in memory and is never saved, so a reload locks everything again.
 */
import { create } from 'zustand';

export interface Challenge {
  a: number;
  b: number;
  answer: number;
}

/** A two-digit by one-digit multiplication, for example 17 × 8 (hard to pass quickly at 7). */
export function makeChallenge(random: () => number = Math.random): Challenge {
  const a = 12 + Math.floor(random() * 88); // 12–99
  const b = 3 + Math.floor(random() * 7); // 3–9
  return { a, b, answer: a * b };
}

/** A fresh challenge that differs from the previous one. */
export function nextChallenge(previous: Challenge | null, random: () => number = Math.random) {
  let challenge = makeChallenge(random);
  for (let i = 0; previous && i < 10; i++) {
    if (challenge.a !== previous.a || challenge.b !== previous.b) break;
    challenge = makeChallenge(random);
  }
  return challenge;
}

interface ParentGateState {
  unlocked: boolean;
  unlock: () => void;
  lock: () => void;
}

export const useParentGate = create<ParentGateState>()((set) => ({
  unlocked: false,
  unlock: () => set({ unlocked: true }),
  lock: () => set({ unlocked: false }),
}));
