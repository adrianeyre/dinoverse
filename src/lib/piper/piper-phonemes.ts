/**
 * Turns a sentence into the numbers a Piper voice's model reads (ADR 0007),
 * as Piper itself does: eSpeak NG's phonemes for each clause, keeping the
 * punctuation between clauses for the tune of the voice.
 */

/** The parts of a voice's `.onnx.json` config the worker uses. */
export interface PiperConfig {
  audio: { sample_rate: number };
  espeak: { voice: string };
  inference: { noise_scale: number; length_scale: number; noise_w: number };
  num_speakers: number;
  speaker_id_map?: Partial<Record<string, number>>;
  phoneme_id_map: Partial<Record<string, number[]>>;
  /** Piper 1.5's voices speak some vowel pairs, such as "aɪ", as one phoneme. */
  vowel_clusters?: string[][];
}

export function isPiperConfig(value: unknown): value is PiperConfig {
  return (
    typeof value === 'object' &&
    value !== null &&
    'audio' in value &&
    'espeak' in value &&
    'inference' in value &&
    'num_speakers' in value &&
    'phoneme_id_map' in value
  );
}

/**
 * Splits eSpeak NG's phonemes into the symbols a Piper voice knows: one symbol
 * a code point, after Unicode NFD, so an accent mark is a symbol of its own;
 * and, for voices made with Piper 1.5, each vowel pair the voice lists in its
 * `vowel_clusters` joined back into one symbol, such as "aɪ".
 */
export function splitPhonemes(
  phonemes: string,
  vowelClusters: readonly (readonly string[])[] = [],
): string[] {
  const symbols = Array.from(phonemes.normalize('NFD'));
  if (vowelClusters.length === 0) return symbols;
  const clusters = new Set(vowelClusters.map((cluster) => cluster.join('\u0000')));
  const longest = Math.max(...vowelClusters.map((cluster) => cluster.length));
  const merged: string[] = [];
  let index = 0;
  while (index < symbols.length) {
    let matched = 0;
    for (let length = Math.min(longest, symbols.length - index); length > 1; length -= 1) {
      if (clusters.has(symbols.slice(index, index + length).join('\u0000'))) {
        matched = length;
        break;
      }
    }
    if (matched === 0) {
      merged.push(symbols[index]!);
      index += 1;
    } else {
      merged.push(symbols.slice(index, index + matched).join(''));
      index += matched;
    }
  }
  return merged;
}

const CLAUSE_BREAK = /([,;:.!?])/;

/** eSpeak NG's phonemes for some text, in the given eSpeak voice, e.g. "en-gb-x-rp". */
export type Phonemize = (text: string, espeakVoice: string) => Promise<string[]>;

/** The phoneme numbers for a sentence: start, each phoneme then a pad, end. Unknown symbols are left out. */
export async function phonemeIds(
  sentence: string,
  config: PiperConfig,
  phonemize: Phonemize,
): Promise<number[]> {
  const map = config.phoneme_id_map;
  const pad = map['_'] ?? [];
  const ids = [...(map['^'] ?? [])];
  for (const piece of sentence.split(CLAUSE_BREAK)) {
    const text = piece.trim();
    if (text === '') continue;
    const isBreak = CLAUSE_BREAK.test(text);
    const phonemes = isBreak ? text : (await phonemize(text, config.espeak.voice)).join(' ');
    for (const symbol of [
      ...splitPhonemes(phonemes, config.vowel_clusters),
      ...(isBreak ? [] : [' ']),
    ]) {
      const symbolIds = map[symbol];
      if (symbolIds !== undefined) ids.push(...symbolIds, ...pad);
    }
  }
  ids.push(...(map['$'] ?? []));
  return ids;
}

/** The loudest a sentence is made, and the most it is turned up, so quiet voices aren't hard to hear. */
const LOUDEST_PEAK = 0.9;
const GREATEST_GAIN = 3;

/** Evens out a sentence's loudness across voices. */
export function normaliseLoudness(samples: Float32Array): Float32Array {
  let peak = 0;
  for (const s of samples) peak = Math.max(peak, Math.abs(s));
  const gain = peak === 0 ? 1 : Math.min(GREATEST_GAIN, LOUDEST_PEAK / peak);
  return samples.map((s) => s * gain);
}

/**
 * Piper's `length_scale` for a reading speed: a longer length is slower speech,
 * so the voice's own length is divided by the chosen speed.
 */
export const lengthScale = (config: PiperConfig, rate: number): number =>
  config.inference.length_scale / (rate > 0 ? rate : 1);

/** A many-speaker model's speaker number, from its name (e.g. VCTK's "p245"); 0 for a one-speaker model. */
export function speakerId(config: PiperConfig, speaker: string | undefined): number {
  if (config.num_speakers <= 1 || speaker === undefined) return 0;
  return config.speaker_id_map?.[speaker] ?? 0;
}
