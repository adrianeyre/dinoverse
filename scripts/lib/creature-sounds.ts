/**
 * Recipes for each Creature's self-made call and footsteps (A1). Nobody knows what these animals
 * sounded like, so the calls follow what scientists suggest is possible: deep closed-mouth
 * rumbles and booms like big birds and crocodiles, hisses, snorts, and Parasaurolophus's honk
 * through its hollow crest. Each recipe has a short text alternative for the Creature page.
 */
import {
  bandpass,
  brownNoise,
  declick,
  lowpass,
  mixInto,
  normalise,
  oscillator,
  seeded,
  seedOf,
  shape,
  silence,
  whiteNoise,
  wobble,
  highpass,
  type Curve,
  type Signal,
  type Wave,
  valueAt,
} from './synth.ts';
import { hundredRecipe } from './creature-sounds-hundred.ts';
import { HUNDRED_SOUND_FACTS } from './creature-sounds-hundred-data.ts';

export interface CallRecipe {
  seconds: number;
  /** Text alternative shown with the play button. */
  description: string;
  /** A pitched voice, softened with a low-pass. */
  voice?: {
    pitch: Curve;
    wave: Wave;
    tone: Curve;
    level: number;
    /** [Hz, depth as a fraction of the pitch]. */
    vibrato?: [number, number];
    /** A resonant band on the voice, like a hollow crest or throat. */
    resonance?: { centre: number; q: number; level: number };
  };
  /** A deep, closed-mouth rumble of brown noise. */
  rumble?: { tone: number; level: number };
  /** A breathy hiss of band-passed noise. */
  hiss?: { centre: Curve; q: number; level: number };
  /** Loudness over one call (or one pulse, with `pulses`). */
  envelope: [number, number][];
  /** Repeat the envelope as separate grunts or caws. */
  pulses?: { count: number; every: number };
  /** [Hz, depth] amplitude wobble, for rattles and growls. */
  tremolo?: [number, number];
}

export interface FootstepsRecipe {
  seconds: number;
  description: string;
  /** When each foot lands, in seconds. */
  steps: number[];
  /** The pitch of the thud in Hz: lower means heavier. */
  thud: number;
  /** How long each thud rings, in seconds. */
  decay: number;
  /** The scuff of feet or claws on the ground (0–1) and how bright it is (Hz). */
  crunch: number;
  crunchTone: number;
  /** A splash of shallow water with each step (0–1). */
  splash?: number;
}

export interface CreatureSoundRecipe {
  call: CallRecipe;
  footsteps: FootstepsRecipe;
}

const rise = (from: number, to: number, seconds: number): Curve => [
  [0, from],
  [seconds, to],
];

export const CREATURE_SOUNDS: Record<string, CreatureSoundRecipe> = {
  allosaurus: {
    call: {
      seconds: 3,
      description: 'A low, growly rumble that rises a little, like a big bird clearing its throat.',
      rumble: { tone: 160, level: 0.8 },
      voice: {
        pitch: [
          [0, 62],
          [1.2, 70],
          [3, 52],
        ],
        wave: 'triangle',
        tone: 320,
        level: 0.8,
      },
      tremolo: [9, 0.35],
      envelope: [
        [0, 0],
        [0.4, 1],
        [2.2, 0.8],
        [3, 0],
      ],
    },
    footsteps: {
      seconds: 3,
      description: 'Quick, heavy steps on two clawed feet.',
      steps: [0.2, 0.95, 1.7, 2.45],
      thud: 55,
      decay: 0.28,
      crunch: 0.45,
      crunchTone: 900,
    },
  },
  'tyrannosaurus-rex': {
    call: {
      seconds: 4,
      description:
        'A very deep, closed-mouth rumble, like a giant bird cooing. You would feel it as much as hear it.',
      rumble: { tone: 120, level: 1 },
      voice: {
        pitch: [
          [0, 48],
          [1.5, 42],
          [4, 36],
        ],
        wave: 'sine',
        tone: 220,
        level: 0.9,
      },
      tremolo: [6, 0.3],
      envelope: [
        [0, 0],
        [0.6, 1],
        [2.8, 0.9],
        [4, 0],
      ],
    },
    footsteps: {
      seconds: 3.2,
      description: 'Slow, heavy thuds on two big feet that shake the ground.',
      steps: [0.2, 1.2, 2.2],
      thud: 45,
      decay: 0.35,
      crunch: 0.35,
      crunchTone: 600,
    },
  },
  triceratops: {
    call: {
      seconds: 2.6,
      description: 'Three short, snorting grunts through its big nose.',
      voice: { pitch: rise(92, 80, 2.6), wave: 'saw', tone: 350, level: 0.6 },
      hiss: { centre: 500, q: 1.2, level: 0.7 },
      envelope: [
        [0, 0],
        [0.05, 1],
        [0.45, 0.25],
        [0.65, 0],
      ],
      pulses: { count: 3, every: 0.8 },
    },
    footsteps: {
      seconds: 3,
      description: 'Heavy, steady steps on four feet: da-dum, da-dum, da-dum.',
      steps: [0.2, 0.45, 1.1, 1.35, 2, 2.25],
      thud: 60,
      decay: 0.25,
      crunch: 0.4,
      crunchTone: 700,
    },
  },
  stegosaurus: {
    call: {
      seconds: 3,
      description: 'A slow, breathy huff and hiss, twice, with a soft low hum underneath.',
      hiss: { centre: rise(900, 600, 3), q: 0.8, level: 1 },
      voice: { pitch: 70, wave: 'sine', tone: 150, level: 0.4 },
      envelope: [
        [0, 0],
        [0.3, 1],
        [1.2, 0.5],
        [1.5, 0.1],
        [1.7, 0.9],
        [2.6, 0.4],
        [3, 0],
      ],
    },
    footsteps: {
      seconds: 3.2,
      description: 'Plodding steps on four short legs, with a gentle thump each time.',
      steps: [0.2, 0.5, 1.2, 1.5, 2.2, 2.5],
      thud: 65,
      decay: 0.22,
      crunch: 0.45,
      crunchTone: 800,
    },
  },
  velociraptor: {
    call: {
      seconds: 2.5,
      description: 'A quick, rattling hiss and chirrup, a bit like a cross bird.',
      hiss: { centre: rise(2500, 1800, 2.5), q: 3, level: 0.8 },
      voice: {
        pitch: rise(600, 520, 2.5),
        wave: 'triangle',
        tone: 1500,
        level: 0.5,
        vibrato: [18, 0.05],
      },
      tremolo: [22, 0.7],
      envelope: [
        [0, 0],
        [0.1, 1],
        [1.8, 0.7],
        [2.5, 0],
      ],
    },
    footsteps: {
      seconds: 2,
      description: 'Quick, light steps on two feet, with a scratch of claws.',
      steps: [0.15, 0.45, 0.75, 1.05, 1.35, 1.65],
      thud: 140,
      decay: 0.08,
      crunch: 0.9,
      crunchTone: 2500,
    },
  },
  brachiosaurus: {
    call: {
      seconds: 4.5,
      description:
        'A long, very low hum that slowly rises and falls, like a huge foghorn far away.',
      voice: {
        pitch: [
          [0, 34],
          [2, 40],
          [4.5, 32],
        ],
        wave: 'sine',
        tone: 140,
        level: 1,
        vibrato: [2, 0.02],
      },
      rumble: { tone: 90, level: 0.6 },
      envelope: [
        [0, 0],
        [1.4, 1],
        [3.2, 0.8],
        [4.5, 0],
      ],
    },
    footsteps: {
      seconds: 3.8,
      description: 'Giant, slow booms, far apart, from feet as big as a bath.',
      steps: [0.3, 1.6, 2.9],
      thud: 32,
      decay: 0.5,
      crunch: 0.25,
      crunchTone: 400,
    },
  },
  diplodocus: {
    call: {
      seconds: 4,
      description: 'A low, wobbling hum, like a big drum humming to itself.',
      voice: { pitch: rise(55, 50, 4), wave: 'triangle', tone: 180, level: 1 },
      rumble: { tone: 100, level: 0.5 },
      tremolo: [3, 0.35],
      envelope: [
        [0, 0],
        [0.9, 1],
        [3, 0.8],
        [4, 0],
      ],
    },
    footsteps: {
      seconds: 3.8,
      description: 'Very heavy, slow steps on four huge feet: boom-boom, boom-boom.',
      steps: [0.3, 0.7, 1.6, 2, 2.9, 3.3],
      thud: 38,
      decay: 0.45,
      crunch: 0.25,
      crunchTone: 450,
    },
  },
  parasaurolophus: {
    call: {
      seconds: 3.5,
      description:
        'A long, low honk like a trombone. Scientists think air moving through its hollow crest made a sound a bit like this.',
      voice: {
        pitch: [
          [0, 98],
          [0.3, 110],
          [3, 104],
          [3.5, 90],
        ],
        wave: 'saw',
        tone: 900,
        level: 1,
        vibrato: [5, 0.015],
        resonance: { centre: 440, q: 4, level: 0.6 },
      },
      envelope: [
        [0, 0],
        [0.25, 1],
        [2.8, 0.85],
        [3.5, 0],
      ],
    },
    footsteps: {
      seconds: 2.6,
      description: 'Medium steps at a steady walk, mostly on its back legs.',
      steps: [0.2, 0.8, 1.4, 2],
      thud: 75,
      decay: 0.2,
      crunch: 0.5,
      crunchTone: 900,
    },
  },
  ankylosaurus: {
    call: {
      seconds: 2.6,
      description: 'Four short, low, nasal grunts, like a snuffly tank.',
      voice: { pitch: 75, wave: 'square', tone: 300, level: 0.5 },
      rumble: { tone: 150, level: 0.6 },
      hiss: { centre: 350, q: 1, level: 0.4 },
      envelope: [
        [0, 0],
        [0.05, 1],
        [0.35, 0.3],
        [0.5, 0],
      ],
      pulses: { count: 4, every: 0.6 },
    },
    footsteps: {
      seconds: 2.9,
      description: 'Short, heavy, plodding steps on four stubby legs.',
      steps: [0.2, 0.4, 0.9, 1.1, 1.6, 1.8, 2.3, 2.5],
      thud: 70,
      decay: 0.2,
      crunch: 0.6,
      crunchTone: 700,
    },
  },
  spinosaurus: {
    call: {
      seconds: 3.5,
      description: 'A gurgling rumble with a watery hiss, a bit like a crocodile growling.',
      rumble: { tone: 160, level: 1 },
      hiss: { centre: 1400, q: 0.7, level: 0.4 },
      voice: { pitch: rise(60, 50, 3.5), wave: 'sine', tone: 150, level: 0.6 },
      tremolo: [9, 0.4],
      envelope: [
        [0, 0],
        [0.5, 1],
        [2.6, 0.8],
        [3.5, 0],
      ],
    },
    footsteps: {
      seconds: 2.8,
      description: 'Heavy steps splashing through shallow water.',
      steps: [0.2, 1.1, 2],
      thud: 55,
      decay: 0.3,
      crunch: 0.2,
      crunchTone: 600,
      splash: 0.8,
    },
  },
  pteranodon: {
    call: {
      seconds: 2.3,
      description: 'Three croaky caws, a bit like a big heron.',
      voice: {
        pitch: rise(420, 340, 2.3),
        wave: 'saw',
        tone: 2000,
        level: 0.8,
        resonance: { centre: 900, q: 3, level: 0.6 },
      },
      hiss: { centre: 1500, q: 1, level: 0.3 },
      envelope: [
        [0, 0],
        [0.04, 1],
        [0.3, 0.4],
        [0.45, 0],
      ],
      pulses: { count: 3, every: 0.7 },
    },
    footsteps: {
      seconds: 1.8,
      description: 'Light, shuffling steps on all fours, with its wings folded up.',
      steps: [0.15, 0.35, 0.7, 0.9, 1.25, 1.45],
      thud: 180,
      decay: 0.06,
      crunch: 0.5,
      crunchTone: 2000,
    },
  },
  styracosaurus: {
    call: {
      seconds: 2.4,
      description: 'Two deep, snorting huffs through its big nose, like an annoyed rhino.',
      voice: { pitch: rise(88, 76, 2.4), wave: 'saw', tone: 320, level: 0.55 },
      hiss: { centre: 600, q: 1.1, level: 0.8 },
      envelope: [
        [0, 0],
        [0.06, 1],
        [0.55, 0.3],
        [0.8, 0],
      ],
      pulses: { count: 2, every: 1.1 },
    },
    footsteps: {
      seconds: 2.8,
      description: 'Steady, heavy steps on four hoofed feet.',
      steps: [0.2, 0.42, 1, 1.22, 1.8, 2.02],
      thud: 64,
      decay: 0.22,
      crunch: 0.45,
      crunchTone: 750,
    },
  },
  euoplocephalus: {
    call: {
      seconds: 3,
      description: 'A low, booming honk through its looping nose, then a snuffle.',
      voice: {
        pitch: [
          [0, 66],
          [1.2, 72],
          [3, 58],
        ],
        wave: 'square',
        tone: 260,
        level: 0.6,
        resonance: { centre: 220, q: 3, level: 0.5 },
      },
      rumble: { tone: 140, level: 0.5 },
      envelope: [
        [0, 0],
        [0.3, 1],
        [1.8, 0.7],
        [3, 0],
      ],
    },
    footsteps: {
      seconds: 2.9,
      description: 'Slow, heavy, plodding steps with a clack of armour.',
      steps: [0.2, 0.45, 0.95, 1.2, 1.7, 1.95, 2.45],
      thud: 68,
      decay: 0.2,
      crunch: 0.65,
      crunchTone: 1100,
    },
  },
  brontosaurus: {
    call: {
      seconds: 4.5,
      description: 'A huge, low rumble that rolls on and on, like distant thunder.',
      rumble: { tone: 80, level: 1 },
      voice: {
        pitch: [
          [0, 30],
          [2, 36],
          [4.5, 28],
        ],
        wave: 'sine',
        tone: 120,
        level: 0.9,
      },
      tremolo: [2.5, 0.3],
      envelope: [
        [0, 0],
        [1.2, 1],
        [3.4, 0.8],
        [4.5, 0],
      ],
    },
    footsteps: {
      seconds: 4,
      description: 'Enormous, slow booms on four giant feet: BOOM-boom, BOOM-boom.',
      steps: [0.3, 0.75, 1.8, 2.25, 3.3],
      thud: 30,
      decay: 0.55,
      crunch: 0.2,
      crunchTone: 380,
    },
  },
  amargasaurus: {
    call: {
      seconds: 3.4,
      description: 'A wavering, hooting hum, rising and falling like a big pigeon cooing.',
      voice: {
        pitch: [
          [0, 60],
          [1, 72],
          [2.2, 58],
          [3.4, 66],
        ],
        wave: 'triangle',
        tone: 260,
        level: 1,
        vibrato: [4, 0.03],
      },
      rumble: { tone: 110, level: 0.4 },
      envelope: [
        [0, 0],
        [0.6, 1],
        [2.6, 0.8],
        [3.4, 0],
      ],
    },
    footsteps: {
      seconds: 3.4,
      description: 'Big, slow, heavy steps on four legs.',
      steps: [0.3, 0.7, 1.5, 1.9, 2.7, 3.1],
      thud: 42,
      decay: 0.4,
      crunch: 0.3,
      crunchTone: 500,
    },
  },
  minmi: {
    call: {
      seconds: 2,
      description: 'Quick little snuffly grunts, like a busy pig looking for food.',
      voice: { pitch: 120, wave: 'square', tone: 450, level: 0.45 },
      hiss: { centre: 700, q: 1.2, level: 0.5 },
      envelope: [
        [0, 0],
        [0.03, 1],
        [0.2, 0.3],
        [0.3, 0],
      ],
      pulses: { count: 5, every: 0.36 },
    },
    footsteps: {
      seconds: 2.4,
      description: 'Light, quick, pattering steps on four short legs.',
      steps: [0.15, 0.3, 0.6, 0.75, 1.05, 1.2, 1.5, 1.65, 1.95, 2.1],
      thud: 110,
      decay: 0.12,
      crunch: 0.55,
      crunchTone: 1300,
    },
  },
  iguanodon: {
    call: {
      seconds: 3,
      description: 'A deep, closed-mouth hoot and rumble, twice, like a huge pigeon cooing.',
      rumble: { tone: 140, level: 0.6 },
      voice: {
        pitch: rise(85, 70, 1.2),
        wave: 'sine',
        tone: 260,
        level: 0.9,
        resonance: { centre: 220, q: 3, level: 0.4 },
      },
      envelope: [
        [0, 0],
        [0.2, 1],
        [1, 0.7],
        [1.3, 0],
      ],
      pulses: { count: 2, every: 1.5 },
    },
    footsteps: {
      seconds: 3.2,
      description: 'Heavy, slow steps on four legs, the back feet thumping hardest.',
      steps: [0.2, 0.55, 1.2, 1.55, 2.2, 2.55],
      thud: 62,
      decay: 0.24,
      crunch: 0.45,
      crunchTone: 800,
    },
  },
  pachycephalosaurus: {
    call: {
      seconds: 2.4,
      description: 'Three short, snorting grunts, like a goat huffing before a head-butt.',
      voice: { pitch: 120, wave: 'square', tone: 400, level: 0.5 },
      hiss: { centre: 900, q: 1, level: 0.6 },
      envelope: [
        [0, 0],
        [0.04, 1],
        [0.3, 0.3],
        [0.45, 0],
      ],
      pulses: { count: 3, every: 0.7 },
    },
    footsteps: {
      seconds: 2.2,
      description: 'Quick, light steps on two feet.',
      steps: [0.2, 0.6, 1, 1.4, 1.8],
      thud: 95,
      decay: 0.14,
      crunch: 0.55,
      crunchTone: 1100,
    },
  },
  maiasaura: {
    call: {
      seconds: 3.2,
      description: 'A soft, low, rising bellow, like a cow calling to its calf.',
      voice: {
        pitch: [
          [0, 90],
          [1.5, 115],
          [3.2, 95],
        ],
        wave: 'saw',
        tone: 600,
        level: 0.9,
        vibrato: [4, 0.02],
      },
      rumble: { tone: 150, level: 0.4 },
      envelope: [
        [0, 0],
        [0.4, 1],
        [2.6, 0.8],
        [3.2, 0],
      ],
    },
    footsteps: {
      seconds: 3,
      description: 'Slow, heavy steps on four legs.',
      steps: [0.2, 0.5, 1.2, 1.5, 2.2, 2.5],
      thud: 68,
      decay: 0.22,
      crunch: 0.5,
      crunchTone: 850,
    },
  },
  psittacosaurus: {
    call: {
      seconds: 2,
      description: 'Quick, squeaky chirps and clicks, like a big parrot chattering.',
      voice: { pitch: rise(700, 500, 0.25), wave: 'triangle', tone: 2400, level: 0.7 },
      hiss: { centre: 2500, q: 1.5, level: 0.3 },
      envelope: [
        [0, 0],
        [0.03, 1],
        [0.15, 0.4],
        [0.25, 0],
      ],
      pulses: { count: 5, every: 0.38 },
    },
    footsteps: {
      seconds: 2,
      description: 'Light, pattering steps on two small feet.',
      steps: [0.2, 0.5, 0.8, 1.1, 1.4, 1.7],
      thud: 130,
      decay: 0.08,
      crunch: 0.6,
      crunchTone: 1500,
    },
  },
  regaliceratops: {
    call: {
      seconds: 2.8,
      description: 'Two deep, snorting bellows, like a big rhino huffing.',
      rumble: { tone: 150, level: 0.7 },
      voice: { pitch: rise(80, 65, 1), wave: 'square', tone: 280, level: 0.5 },
      hiss: { centre: 500, q: 1, level: 0.4 },
      envelope: [
        [0, 0],
        [0.1, 1],
        [0.8, 0.5],
        [1.1, 0],
      ],
      pulses: { count: 2, every: 1.4 },
    },
    footsteps: {
      seconds: 3,
      description: 'Heavy, plodding steps on four sturdy legs.',
      steps: [0.2, 0.45, 1.1, 1.35, 2, 2.25],
      thud: 66,
      decay: 0.22,
      crunch: 0.5,
      crunchTone: 750,
    },
  },
  carnotaurus: {
    call: {
      seconds: 3,
      description: 'A deep, snorting growl in short bursts, like a big bull huffing.',
      rumble: { tone: 150, level: 0.9 },
      voice: { pitch: rise(58, 46, 0.8), wave: 'saw', tone: 380, level: 0.6 },
      hiss: { centre: 700, q: 1.2, level: 0.35 },
      envelope: [
        [0, 0],
        [0.08, 1],
        [0.5, 0.6],
        [0.8, 0],
      ],
      pulses: { count: 3, every: 0.95 },
      tremolo: [14, 0.3],
    },
    footsteps: {
      seconds: 2.6,
      description: 'Fast, heavy steps on two long legs.',
      steps: [0.15, 0.7, 1.25, 1.8, 2.35],
      thud: 58,
      decay: 0.25,
      crunch: 0.4,
      crunchTone: 850,
    },
  },
  dilophosaurus: {
    call: {
      seconds: 2.5,
      description:
        'A hooting, bird-like call that rises and falls, echoing a little through its crests.',
      voice: {
        pitch: [
          [0, 110],
          [0.6, 150],
          [1.4, 95],
          [2.5, 80],
        ],
        wave: 'triangle',
        tone: 900,
        level: 0.8,
        resonance: { centre: 520, q: 4, level: 0.5 },
      },
      rumble: { tone: 220, level: 0.3 },
      envelope: [
        [0, 0],
        [0.3, 1],
        [1.6, 0.7],
        [2.5, 0],
      ],
    },
    footsteps: {
      seconds: 2.2,
      description: 'Light, quick steps on three clawed toes.',
      steps: [0.1, 0.5, 0.9, 1.3, 1.7, 2.1],
      thud: 85,
      decay: 0.16,
      crunch: 0.55,
      crunchTone: 1300,
    },
  },
  ceratosaurus: {
    call: {
      seconds: 3,
      description: 'A rough, rattling growl that ends in a low hiss.',
      rumble: { tone: 170, level: 0.7 },
      voice: {
        pitch: [
          [0, 70],
          [1, 78],
          [3, 55],
        ],
        wave: 'saw',
        tone: 420,
        level: 0.6,
      },
      hiss: { centre: rise(1200, 2400, 3), q: 1, level: 0.4 },
      tremolo: [18, 0.45],
      envelope: [
        [0, 0],
        [0.3, 1],
        [2, 0.7],
        [3, 0],
      ],
    },
    footsteps: {
      seconds: 2.8,
      description: 'Steady, heavy steps on two clawed feet.',
      steps: [0.2, 0.9, 1.6, 2.3],
      thud: 62,
      decay: 0.24,
      crunch: 0.45,
      crunchTone: 950,
    },
  },
  suchomimus: {
    call: {
      seconds: 3,
      description: 'A low, crocodile-like bellow with a gurgle, rumbling over the water.',
      rumble: { tone: 130, level: 0.9 },
      voice: {
        pitch: rise(52, 44, 3),
        wave: 'triangle',
        tone: 300,
        level: 0.6,
        vibrato: [7, 0.06],
      },
      envelope: [
        [0, 0],
        [0.5, 1],
        [2.2, 0.8],
        [3, 0],
      ],
      tremolo: [6, 0.4],
    },
    footsteps: {
      seconds: 3,
      description: 'Heavy steps splashing through shallow water.',
      steps: [0.2, 0.95, 1.7, 2.45],
      thud: 55,
      decay: 0.3,
      crunch: 0.2,
      crunchTone: 700,
      splash: 0.7,
    },
  },
  baryonyx: {
    call: {
      seconds: 2.6,
      description: 'A deep, croaking grunt, repeated, like a giant heron or crocodile.',
      rumble: { tone: 160, level: 0.7 },
      voice: { pitch: rise(80, 60, 0.6), wave: 'square', tone: 500, level: 0.5 },
      hiss: { centre: 900, q: 1.5, level: 0.2 },
      envelope: [
        [0, 0],
        [0.06, 1],
        [0.35, 0.5],
        [0.6, 0],
      ],
      pulses: { count: 3, every: 0.8 },
    },
    footsteps: {
      seconds: 3,
      description: 'Heavy steps along a muddy riverbank, with a little splash.',
      steps: [0.2, 0.95, 1.7, 2.45],
      thud: 58,
      decay: 0.28,
      crunch: 0.3,
      crunchTone: 800,
      splash: 0.4,
    },
  },
  gallimimus: {
    call: {
      seconds: 2.5,
      description: 'A soft, booming coo and a few short honks, like an ostrich or an emu.',
      rumble: { tone: 220, level: 0.5 },
      voice: {
        pitch: rise(150, 120, 0.5),
        wave: 'triangle',
        tone: 600,
        level: 0.8,
      },
      envelope: [
        [0, 0],
        [0.08, 1],
        [0.35, 0.6],
        [0.5, 0],
      ],
      pulses: { count: 4, every: 0.6 },
    },
    footsteps: {
      seconds: 2,
      description: 'Very quick, light running steps on two long legs.',
      steps: [0.1, 0.32, 0.54, 0.76, 0.98, 1.2, 1.42, 1.64],
      thud: 110,
      decay: 0.1,
      crunch: 0.5,
      crunchTone: 1600,
    },
  },
  utahraptor: {
    call: {
      seconds: 3,
      description:
        'A deep, rattling hiss that rises into a throaty growl, like a big bird of prey.',
      hiss: { centre: rise(1800, 1200, 3), q: 2.5, level: 0.7 },
      rumble: { tone: 260, level: 0.5 },
      voice: {
        pitch: rise(180, 140, 3),
        wave: 'triangle',
        tone: 700,
        level: 0.6,
        vibrato: [12, 0.06],
      },
      tremolo: [16, 0.6],
      envelope: [
        [0, 0],
        [0.2, 1],
        [2.2, 0.7],
        [3, 0],
      ],
    },
    footsteps: {
      seconds: 2.5,
      description: 'Heavy, careful steps on two feet, with a scrape of claws.',
      steps: [0.2, 0.75, 1.3, 1.85],
      thud: 85,
      decay: 0.16,
      crunch: 0.7,
      crunchTone: 1800,
    },
  },
  therizinosaurus: {
    call: {
      seconds: 4,
      description: 'A slow, very deep, closed-mouth boom, like a giant pigeon cooing.',
      rumble: { tone: 120, level: 0.9 },
      voice: {
        pitch: [
          [0, 48],
          [1.5, 56],
          [4, 44],
        ],
        wave: 'sine',
        tone: 240,
        level: 0.8,
        resonance: { centre: 180, q: 4, level: 0.4 },
      },
      envelope: [
        [0, 0],
        [0.8, 1],
        [3, 0.8],
        [4, 0],
      ],
    },
    footsteps: {
      seconds: 3.5,
      description: 'Slow, heavy, padding steps on two wide feet.',
      steps: [0.3, 1.3, 2.3, 3.3],
      thud: 45,
      decay: 0.35,
      crunch: 0.3,
      crunchTone: 700,
    },
  },
  deinonychus: {
    call: {
      seconds: 2.5,
      description: 'A sharp hiss and a string of quick, harsh chirps, like a hawk or a heron.',
      hiss: { centre: rise(2200, 1600, 2.5), q: 3, level: 0.6 },
      voice: {
        pitch: rise(420, 360, 0.25),
        wave: 'saw',
        tone: 1300,
        level: 0.6,
      },
      envelope: [
        [0, 0],
        [0.04, 1],
        [0.18, 0.4],
        [0.25, 0],
      ],
      pulses: { count: 6, every: 0.35 },
    },
    footsteps: {
      seconds: 2,
      description: 'Quick, springy steps on two feet, with a click of claws.',
      steps: [0.15, 0.48, 0.81, 1.14, 1.47, 1.8],
      thud: 120,
      decay: 0.1,
      crunch: 0.85,
      crunchTone: 2300,
    },
  },
  deinocheirus: {
    call: {
      seconds: 4,
      description: 'A deep, slow boom and a low grunt, like a huge bird calling across a marsh.',
      rumble: { tone: 100, level: 0.9 },
      voice: {
        pitch: [
          [0, 60],
          [1.2, 52],
          [2.4, 70],
          [4, 40],
        ],
        wave: 'saw',
        tone: 300,
        level: 0.7,
        resonance: { centre: 220, q: 4, level: 0.4 },
      },
      envelope: [
        [0, 0],
        [0.5, 1],
        [1.8, 0.6],
        [2.4, 0.9],
        [4, 0],
      ],
    },
    footsteps: {
      seconds: 4,
      description: 'Heavy, slow steps squelching through mud.',
      steps: [0.4, 1.5, 2.6, 3.7],
      thud: 40,
      decay: 0.4,
      crunch: 0.45,
      crunchTone: 500,
    },
  },
  // The hundred procedural Creatures: recipes worked out from their kind, weight and feet.
  ...Object.fromEntries(
    Object.entries(HUNDRED_SOUND_FACTS).map(([id, facts]) => [id, hundredRecipe(id, facts)]),
  ),
};

/** The envelope repeated once per pulse. */
function pulsed(recipe: CallRecipe): [number, number][] {
  if (!recipe.pulses) return recipe.envelope;
  const { count, every } = recipe.pulses;
  return Array.from({ length: count }, (_, k) =>
    recipe.envelope.map(([t, v]) => [t + k * every, v] as [number, number]),
  ).flat();
}

export function renderCall(id: string, recipe: CallRecipe): Signal {
  const random = seeded(seedOf(`${id}-call`));
  const { seconds } = recipe;
  const out = silence(seconds);
  if (recipe.voice) {
    const { pitch, wave, tone, level, vibrato, resonance } = recipe.voice;
    const frequency: Curve = vibrato
      ? (t) => valueAt(pitch, t) * (1 + vibrato[1] * Math.sin(2 * Math.PI * vibrato[0] * t))
      : pitch;
    const voice = lowpass(oscillator(seconds, frequency, wave), tone, 2);
    mixInto(out, normalise(voice, 1), level);
    if (resonance) {
      const formant = bandpass(oscillator(seconds, frequency, wave), resonance.centre, resonance.q);
      mixInto(out, normalise(formant, 1), resonance.level);
    }
  }
  if (recipe.rumble) {
    const rumble = lowpass(brownNoise(seconds, random), recipe.rumble.tone, 2);
    mixInto(out, normalise(rumble, 1), recipe.rumble.level);
  }
  if (recipe.hiss) {
    const hiss = bandpass(whiteNoise(seconds, random), recipe.hiss.centre, recipe.hiss.q);
    mixInto(out, normalise(hiss, 1), recipe.hiss.level);
  }
  if (recipe.tremolo) shape(out, wobble(seconds, recipe.tremolo[0], recipe.tremolo[1]));
  shape(out, pulsed(recipe));
  return declick(normalise(highpass(out, 25), 0.89));
}

export function renderFootsteps(id: string, recipe: FootstepsRecipe): Signal {
  const random = seeded(seedOf(`${id}-footsteps`));
  const out = silence(recipe.seconds);
  for (const at of recipe.steps) {
    // Each step is a little different, like real feet.
    const pitch = recipe.thud * (0.92 + random() * 0.16);
    const gain = 0.85 + random() * 0.3;
    const length = recipe.decay * 4;
    const thud = oscillator(length, [
      [0, pitch * 1.8],
      [0.06, pitch],
      [length, pitch * 0.9],
    ]);
    shape(thud, (t) => Math.min(1, t / 0.004) * Math.exp(-t / recipe.decay));
    mixInto(out, thud, gain, at);

    const crunch = lowpass(whiteNoise(0.12, random), recipe.crunchTone, 2);
    shape(crunch, (t) => Math.min(1, t / 0.003) * Math.exp(-t / 0.025));
    mixInto(out, normalise(crunch, 1), recipe.crunch * gain * 0.6, at);

    if (recipe.splash) {
      const splash = highpass(whiteNoise(0.45, random), 1200);
      bandpass(
        splash,
        [
          [0, 3000],
          [0.45, 1200],
        ],
        0.8,
      );
      shape(splash, (t) => Math.min(1, t / 0.02) * Math.exp(-t / 0.12));
      mixInto(out, normalise(splash, 1), recipe.splash * gain * 0.5, at + 0.01);
    }
  }
  return declick(normalise(out, 0.89));
}
