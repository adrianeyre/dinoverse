/**
 * Makes Volcano Maker's sounds (V-M9) as small mono MP3s under public/audio/volcano/ and records
 * their Credit in credits.json. Self-made from scripts/lib/volcano-sounds.ts and released as CC0.
 * Needs ffmpeg.
 *
 * Usage: npm run audio:volcano
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { VOLCANO_SOUNDS, VOLCANO_SOUND_IDS } from '../src/features/volcano/volcano-sound-files.ts';
import { MAX_AUDIO_BYTES } from './lib/audio.ts';
import { writeMp3 } from './lib/synth.ts';
import { renderVolcanoSound } from './lib/volcano-sounds.ts';

const BITRATE_KBPS = 48;
mkdirSync(resolve('public/audio/volcano'), { recursive: true });

for (const id of VOLCANO_SOUND_IDS) {
  const { file } = VOLCANO_SOUNDS[id];
  writeMp3(renderVolcanoSound(id), resolve('public', file), BITRATE_KBPS);
  const bytes = statSync(resolve('public', file)).size;
  if (bytes >= MAX_AUDIO_BYTES) {
    console.error(`✖ public/${file} is ${bytes} bytes; audio must be under 200 KB.`);
    process.exit(1);
  }
  console.log(`✔ Wrote public/${file} (${(bytes / 1024).toFixed(1)} KB)`);
}

const creditsPath = resolve('src/data/credits.json');
const credits = JSON.parse(readFileSync(creditsPath, 'utf8')) as Record<string, unknown>[];
const credit = {
  id: 'dinoverse-volcano-sounds',
  title: 'Volcano Maker rumble, bubbling lava and boom',
  author: 'Dinoverse project',
  licence: 'CC0 1.0',
  modifications:
    'Synthesised from seeded noise and tones by scripts/make-volcano-audio.ts; the loops are crossfaded to loop seamlessly. Encoded as mono MP3.',
  selfMade: true,
  files: VOLCANO_SOUND_IDS.map((id) => VOLCANO_SOUNDS[id].file),
};
const index = credits.findIndex((entry) => entry.id === credit.id);
if (index >= 0) credits[index] = credit;
else credits.push(credit);
writeFileSync(creditsPath, `${JSON.stringify(credits, null, 2)}\n`);
