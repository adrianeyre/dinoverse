/**
 * Volcano Maker's sounds (V-M9): a low rumble and a bubbling-lava loop while lava flows, and a
 * boom for each explosive burst. Shared by the app and scripts/make-volcano-audio.ts, so it must
 * stay free of browser-only code.
 *
 * The loops are built like the world map's ambient loops (see ../world/ambient-loops.ts): a
 * seamless loop with a margin of itself on each side, so MP3 padding never leaves a gap.
 */
export const VOLCANO_LOOP_SECONDS = 8;
export const VOLCANO_LOOP_MARGIN_SECONDS = 1;

export const VOLCANO_SOUNDS = {
  rumble: {
    file: 'audio/volcano/rumble.mp3',
    caption: 'A deep, low rumble from inside the Volcano.',
  },
  bubbling: {
    file: 'audio/volcano/bubbling.mp3',
    caption: 'Thick lava bubbling and blooping.',
  },
  boom: {
    file: 'audio/volcano/boom.mp3',
    caption: 'Boom! The Volcano bursts.',
  },
} as const;

export type VolcanoSoundId = keyof typeof VOLCANO_SOUNDS;
export const VOLCANO_SOUND_IDS = Object.keys(VOLCANO_SOUNDS) as VolcanoSoundId[];
