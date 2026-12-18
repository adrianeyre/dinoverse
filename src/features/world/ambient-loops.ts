/**
 * The ambient soundscapes for the world map (A2, #96): one soft, self-made loop per kind of
 * place. Shared by the app and by scripts/make-ambient-audio.ts, so it must stay free of
 * browser-only code.
 *
 * Each file holds a seamless loop of AMBIENT_LOOP_SECONDS with AMBIENT_MARGIN_SECONDS of the
 * same loop on each side (the loop's end before it, its start after it). The player loops from
 * the margin to margin + loop length. Because the audio on both sides of those points repeats,
 * the loop stays gapless even though MP3 decoders add or trim a few milliseconds of padding.
 */
export const AMBIENT_LOOP_SECONDS = 10;
export const AMBIENT_MARGIN_SECONDS = 1;

export const AMBIENT_SOUNDS = {
  forest: {
    file: 'audio/ambient/forest.mp3',
    description: 'Wind in tall trees and the odd chirping insect.',
  },
  jungle: {
    file: 'audio/ambient/jungle.mp3',
    description: 'A warm, buzzing jungle with insects and croaking frogs.',
  },
  coast: {
    file: 'audio/ambient/coast.mp3',
    description: 'Gentle waves rolling onto a beach.',
  },
  river: {
    file: 'audio/ambient/river.mp3',
    description: 'A wide river burbling and bubbling past.',
  },
  desert: {
    file: 'audio/ambient/desert.mp3',
    description: 'A dry wind blowing sand across the desert.',
  },
  wind: {
    file: 'audio/ambient/wind.mp3',
    description: 'A cold wind howling softly.',
  },
} as const;

export type AmbientId = keyof typeof AMBIENT_SOUNDS;

export const AMBIENT_IDS = Object.keys(AMBIENT_SOUNDS) as AmbientId[];
