/**
 * Makes the world map's ambient soundscapes (PRD A2, A5) as small, seamless mono MP3 loops under
 * public/audio/ambient/, and records their Credit in credits.json.
 *
 * Usage:
 *   npm run audio:ambient            (every soundscape)
 *   npm run audio:ambient -- --id coast
 *
 * The loops are synthesised from filtered noise and short chirps (scripts/lib/ambient-sounds.ts),
 * so they are self-made and released as CC0. Needs ffmpeg. Each aims for 100 KB or less.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  AMBIENT_IDS,
  AMBIENT_SOUNDS,
  type AmbientId,
} from '../src/features/world/ambient-loops.ts';
import { argValue } from './lib/args.ts';
import { AMBIENT_TARGET_BYTES } from './lib/audio.ts';
import { renderAmbient } from './lib/ambient-sounds.ts';
import { writeMp3 } from './lib/synth.ts';

const BITRATE_KBPS = 40;
const only = argValue('id', '');
if (only && !(AMBIENT_IDS as string[]).includes(only)) {
  console.error(`✖ Unknown soundscape "${only}". Choose one of: ${AMBIENT_IDS.join(', ')}`);
  process.exit(1);
}
const ids: AmbientId[] = only ? [only as AmbientId] : AMBIENT_IDS;
mkdirSync(resolve('public/audio/ambient'), { recursive: true });

for (const id of ids) {
  const { file } = AMBIENT_SOUNDS[id];
  writeMp3(renderAmbient(id), resolve('public', file), BITRATE_KBPS);
  const bytes = statSync(resolve('public', file)).size;
  if (bytes > AMBIENT_TARGET_BYTES) {
    console.error(`✖ public/${file} is ${bytes} bytes; ambient loops aim for 100 KB or less.`);
    process.exit(1);
  }
  console.log(`✔ Wrote public/${file} (${(bytes / 1024).toFixed(1)} KB)`);
}

const creditsPath = resolve('src/data/credits.json');
const credits = JSON.parse(readFileSync(creditsPath, 'utf8')) as Record<string, unknown>[];
const credit = {
  id: 'dinoverse-ambient-soundscapes',
  title: 'World map ambient soundscapes',
  author: 'Dinoverse project',
  licence: 'CC0 1.0',
  modifications:
    'Synthesised from filtered noise and short tones by scripts/make-ambient-audio.ts, crossfaded into seamless loops and encoded as mono MP3.',
  selfMade: true,
  files: AMBIENT_IDS.map((id) => AMBIENT_SOUNDS[id].file),
};
const index = credits.findIndex((entry) => entry.id === credit.id);
if (index >= 0) credits[index] = credit;
else credits.push(credit);
writeFileSync(creditsPath, `${JSON.stringify(credits, null, 2)}\n`);
execFileSync('npx', ['prettier', '--write', '--log-level', 'warn', join(creditsPath)]);
console.log('✔ Updated the ambient soundscapes Credit.');
