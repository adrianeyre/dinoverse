/**
 * Call and footstep recipes for the hundred procedural Creatures (added 2026-12-17). Rather than
 * tuning a hundred recipes by hand, each one is worked out from a few facts: the kind of sound
 * (from its body plan), its weight and how many feet it walked on. Heavier animals get deeper
 * voices and slower, deeper footsteps. The descriptions are the text alternatives on the page.
 */
import type { CallRecipe, CreatureSoundRecipe, FootstepsRecipe } from './creature-sounds.ts';

/**
 * rumble: deep closed-mouth boom (big meat-eaters); bellow: long low call (sauropods);
 * grunt: snorting grunts (armoured, plated and horned); honk: resonant honk through a crest
 * (hadrosaurs, iguanodonts); chirp: quick hissing chirps (small meat-eaters, feathered);
 * hoot: soft hoots (small plant-eaters).
 */
export type CallKind = 'rumble' | 'bellow' | 'grunt' | 'honk' | 'chirp' | 'hoot';

export interface HundredSoundFacts {
  kind: CallKind;
  weightKg: number;
  feet: 2 | 4;
  call: string;
  footsteps: string;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** A voice pitch for the body weight: about 300 Hz for a 1 kg animal down to about 30 Hz. */
const pitchFor = (kg: number) => clamp(300 / Math.pow(Math.max(1, kg), 0.22), 28, 320);

function call(kind: CallKind, kg: number, description: string): CallRecipe {
  const p = pitchFor(kg);
  switch (kind) {
    case 'rumble':
      return {
        seconds: 3.2,
        description,
        rumble: { tone: clamp(p * 3, 110, 260), level: 0.9 },
        voice: {
          pitch: [
            [0, p * 1.1],
            [1.3, p * 1.2],
            [3.2, p * 0.85],
          ],
          wave: 'triangle',
          tone: p * 5,
          level: 0.8,
        },
        tremolo: [8, 0.3],
        envelope: [
          [0, 0],
          [0.5, 1],
          [2.4, 0.8],
          [3.2, 0],
        ],
      };
    case 'bellow':
      return {
        seconds: 4,
        description,
        rumble: { tone: 140, level: 0.7 },
        voice: {
          pitch: [
            [0, p * 1.3],
            [1.6, p * 1.5],
            [4, p],
          ],
          wave: 'sine',
          tone: p * 6,
          level: 1,
          vibrato: [3, 0.03],
        },
        envelope: [
          [0, 0],
          [0.9, 1],
          [3, 0.85],
          [4, 0],
        ],
      };
    case 'grunt':
      return {
        seconds: 2.6,
        description,
        voice: {
          pitch: [
            [0, p * 1.6],
            [2.6, p * 1.3],
          ],
          wave: 'saw',
          tone: p * 5,
          level: 0.6,
        },
        hiss: { centre: clamp(p * 7, 350, 1200), q: 1.2, level: 0.6 },
        envelope: [
          [0, 0],
          [0.05, 1],
          [0.4, 0.25],
          [0.6, 0],
        ],
        pulses: { count: 3, every: 0.8 },
      };
    case 'honk':
      return {
        seconds: 3,
        description,
        voice: {
          pitch: [
            [0, p * 2.2],
            [0.4, p * 2.6],
            [3, p * 2],
          ],
          wave: 'saw',
          tone: p * 9,
          level: 0.7,
          resonance: { centre: clamp(p * 6, 180, 700), q: 6, level: 0.8 },
        },
        envelope: [
          [0, 0],
          [0.3, 1],
          [2.2, 0.8],
          [3, 0],
        ],
      };
    case 'chirp':
      return {
        seconds: 2.4,
        description,
        voice: {
          pitch: [
            [0, p * 3],
            [0.15, p * 4.2],
            [0.3, p * 2.6],
          ],
          wave: 'triangle',
          tone: p * 14,
          level: 0.7,
        },
        hiss: { centre: clamp(p * 18, 1500, 4500), q: 1.5, level: 0.55 },
        envelope: [
          [0, 0],
          [0.03, 1],
          [0.22, 0.3],
          [0.32, 0],
        ],
        pulses: { count: 4, every: 0.55 },
      };
    case 'hoot':
      return {
        seconds: 2.6,
        description,
        voice: {
          pitch: [
            [0, p * 2.4],
            [0.3, p * 2.8],
            [0.6, p * 2.2],
          ],
          wave: 'sine',
          tone: p * 10,
          level: 1,
        },
        envelope: [
          [0, 0],
          [0.08, 1],
          [0.5, 0.5],
          [0.7, 0],
        ],
        pulses: { count: 3, every: 0.85 },
      };
  }
}

function footsteps(kg: number, feet: 2 | 4, description: string): FootstepsRecipe {
  // Small animals patter; giants plod.
  const gap = clamp(0.25 + Math.log10(Math.max(1, kg)) * 0.2, 0.25, 1.2);
  const steps: number[] = [];
  for (let t = 0.2; t < 3.0; t += gap) {
    steps.push(Number(t.toFixed(2)));
    if (feet === 4 && t + gap * 0.3 < 3.0) steps.push(Number((t + gap * 0.3).toFixed(2)));
  }
  return {
    seconds: 3.2,
    description,
    steps,
    thud: Math.round(clamp(220 / Math.pow(Math.max(1, kg), 0.2), 32, 200)),
    decay: Number(clamp(0.08 + Math.log10(Math.max(1, kg)) * 0.07, 0.08, 0.45).toFixed(2)),
    crunch: kg < 100 ? 0.6 : 0.4,
    crunchTone: kg < 100 ? 2000 : 800,
  };
}

export function hundredRecipe(id: string, facts: HundredSoundFacts): CreatureSoundRecipe {
  void id;
  return {
    call: call(facts.kind, facts.weightKg, facts.call),
    footsteps: footsteps(facts.weightKg, facts.feet, facts.footsteps),
  };
}
