import type { PiperModelId } from './piper/piper-models';

/**
 * The six read-aloud voices a grown-up can choose in Settings, the same as the
 * learn site's: British, American and Irish English, each male or female.
 * British male is the default.
 *
 * Each is a Piper neural voice, spoken on the device (ADR 0007), so it sounds
 * the same on every device. Where a device can't run Piper, or the voice can't
 * be downloaded, the device's own on-device speech voice reads instead (ADR
 * 0004: voices that send words to a server are never used). The
 * Web Speech API only offers whatever voices the device has and doesn't say
 * whether a voice is male or female, so each choice is then matched to a
 * device voice by its accent and by the well-known names browsers and
 * operating systems give their voices. When the device has no exact match, the
 * closest voice is used and its pitch nudged towards the chosen one, and the
 * settings say so.
 */

export type VoiceGender = 'male' | 'female';
export type VoiceAccent = 'en-GB' | 'en-US' | 'en-IE';
export type VoiceId = 'gb-male' | 'gb-female' | 'us-male' | 'us-female' | 'ie-male' | 'ie-female';

export interface VoiceChoice {
  id: VoiceId;
  /** Shown in the settings, e.g. "British male". */
  label: string;
  accent: VoiceAccent;
  gender: VoiceGender;
  /** The Piper model that speaks it (see `piper-models.ts`). */
  model: PiperModelId;
  /** Which speaker of a many-speaker model, by the name its config gives them. */
  speaker?: string;
}

export const VOICE_CHOICES: readonly VoiceChoice[] = [
  {
    id: 'gb-male',
    label: 'British male',
    accent: 'en-GB',
    gender: 'male',
    model: 'northern-english-male',
  },
  { id: 'gb-female', label: 'British female', accent: 'en-GB', gender: 'female', model: 'cori' },
  { id: 'us-male', label: 'American male', accent: 'en-US', gender: 'male', model: 'joe' },
  {
    id: 'us-female',
    label: 'American female',
    accent: 'en-US',
    gender: 'female',
    model: 'kristin',
  },
  // VCTK's reader p245 is a man from Dublin.
  {
    id: 'ie-male',
    label: 'Irish male',
    accent: 'en-IE',
    gender: 'male',
    model: 'vctk',
    speaker: 'p245',
  },
  { id: 'ie-female', label: 'Irish female', accent: 'en-IE', gender: 'female', model: 'jenny' },
];

export const DEFAULT_VOICE: VoiceId = 'gb-male';

export const isVoiceId = (value: unknown): value is VoiceId =>
  VOICE_CHOICES.some((c) => c.id === value);

export const voiceChoice = (id: VoiceId | null | undefined): VoiceChoice =>
  VOICE_CHOICES.find((c) => c.id === id) ?? VOICE_CHOICES.find((c) => c.id === DEFAULT_VOICE)!;

/**
 * First names of the English voices shipped by Apple, Microsoft (desktop and
 * Edge's online voices), Google and Android, by gender. Matched as whole words
 * of the voice name, e.g. "Microsoft Ryan Online (Natural) - English (United Kingdom)".
 */
const MALE_NAMES = new Set([
  // British
  'daniel',
  'arthur',
  'oliver',
  'george',
  'ryan',
  'thomas',
  'alfie',
  'elliot',
  'ethan',
  'noah',
  'harry',
  'james',
  // American
  'alex',
  'fred',
  'aaron',
  'evan',
  'nathan',
  'tom',
  'david',
  'mark',
  'guy',
  'christopher',
  'eric',
  'roger',
  'steffan',
  'andrew',
  'brian',
  'davis',
  'jason',
  'tony',
  'ralph',
  'junior',
  'albert',
  'bruce',
  'reed',
  'rocko',
  'eddy',
  'grandpa',
  // Irish
  'connor',
  'sean',
  'ronan',
]);

const FEMALE_NAMES = new Set([
  // British
  'kate',
  'serena',
  'stephanie',
  'martha',
  'hazel',
  'susan',
  'libby',
  'sonia',
  'maisie',
  'bella',
  'hollie',
  'abbi',
  'olivia',
  'mia',
  'sienna',
  // American
  'samantha',
  'allison',
  'ava',
  'zoe',
  'nicky',
  'victoria',
  'zira',
  'aria',
  'jenny',
  'michelle',
  'ana',
  'emma',
  'ashley',
  'cora',
  'elizabeth',
  'jane',
  'nancy',
  'sara',
  'kathy',
  'princess',
  'agnes',
  'vicki',
  'flo',
  'sandy',
  'shelley',
  'grandma',
  // Irish
  'moira',
  'emily',
  'orla',
]);

/** The gender of a device voice, from its name; null when it can't be told. */
export function voiceGender(voice: Pick<SpeechSynthesisVoice, 'name'>): VoiceGender | null {
  const words = voice.name.toLowerCase().split(/[^a-z]+/);
  if (words.includes('female')) return 'female';
  if (words.includes('male')) return 'male';
  // Chrome's "Google US English" is a female voice.
  if (/^google us english$/i.test(voice.name.trim())) return 'female';
  for (const word of words) {
    if (MALE_NAMES.has(word)) return 'male';
    if (FEMALE_NAMES.has(word)) return 'female';
  }
  return null;
}

const normaliseLang = (lang: string | undefined) => (lang ?? '').replace('_', '-').toLowerCase();

/** How Read Aloud will speak a voice choice on this device. */
export interface ResolvedVoice {
  /** The device voice to use; undefined leaves it to the browser. */
  voice: SpeechSynthesisVoice | undefined;
  /** 1 for an exact match; lower or higher to lean a stand-in voice towards the chosen gender. */
  pitch: number;
  /** Whether the device has a voice with the chosen accent and gender. */
  exact: boolean;
}

const PITCH: Record<VoiceGender, number> = { male: 0.8, female: 1.25 };

/**
 * The device voice for a choice: one with the same accent and gender if there
 * is one (local voices first, as they work offline); otherwise the same accent
 * with an unknown, then the other, gender; otherwise (for Irish) British, then
 * any English voice of the right gender; otherwise any English voice.
 */
export function resolveVoice(
  voices: readonly SpeechSynthesisVoice[],
  id: VoiceId | null | undefined,
): ResolvedVoice {
  const choice = voiceChoice(id);
  const accent = choice.accent.toLowerCase();
  const english = voices.filter((v) => normaliseLang(v.lang).startsWith('en'));
  const best = (list: SpeechSynthesisVoice[]) => list.find((v) => v.localService) ?? list[0];
  const ofGender = (list: SpeechSynthesisVoice[], gender: VoiceGender | null) =>
    list.filter((v) => voiceGender(v) === gender);
  const opposite: VoiceGender = choice.gender === 'male' ? 'female' : 'male';

  const sameAccent = english.filter((v) => normaliseLang(v.lang) === accent);
  const exact = best(ofGender(sameAccent, choice.gender));
  if (exact) return { voice: exact, pitch: 1, exact: true };

  const nearAccents = choice.accent === 'en-IE' ? ['en-gb'] : [];
  const nearby = english.filter((v) => nearAccents.includes(normaliseLang(v.lang)));
  const candidates: (SpeechSynthesisVoice | undefined)[] = [
    best(ofGender(sameAccent, null)),
    best(ofGender(nearby, choice.gender)),
    best(ofGender(english, choice.gender)),
    best(ofGender(sameAccent, opposite)),
    best(english),
  ];
  const voice = candidates.find((v) => v !== undefined);
  if (!voice) return { voice: undefined, pitch: PITCH[choice.gender], exact: false };
  const gender = voiceGender(voice);
  return { voice, pitch: gender === choice.gender ? 1 : PITCH[choice.gender], exact: false };
}
