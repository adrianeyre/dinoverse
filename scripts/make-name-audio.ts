/**
 * Makes a Creature's name pronunciation recording (PRD F3, §18) as a small mono MP3 under
 * public/audio/names/, and records it in the Creature entry and credits.json.
 *
 * Usage:
 *   npm run audio:name -- --id tyrannosaurus-rex
 *       Synthesises the name slowly with espeak-ng (open source; its output has no licence
 *       restrictions), so the result can be released as CC0.
 *   npm run audio:name -- --id tyrannosaurus-rex --from my-recording.wav --author "A parent"
 *       Encodes a real recording instead (preferred: a parent saying the name).
 *
 * Needs ffmpeg (and espeak-ng when synthesising). Files must stay under 100 KB.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { argValue } from './lib/args.ts';
import { MAX_NAME_AUDIO_BYTES } from './lib/audio.ts';

const id = argValue('id', '');
if (!id) {
  console.error('✖ Pass --id <creature-id>');
  process.exit(1);
}
const from = argValue('from', '');
const author = argValue('author', from ? 'Dinoverse family' : 'Dinoverse project');
const dataDir = resolve('src/data');
const creaturePath = join(dataDir, 'creatures', `${id}.json`);
const creature = JSON.parse(readFileSync(creaturePath, 'utf8'));
const relative = `audio/names/${id}.mp3`;
const output = resolve('public', relative);

let source = from ? resolve(from) : '';
if (!source) {
  // espeak-ng speaking the name slowly (100 wpm) with a British English voice.
  source = join(mkdtempSync(join(tmpdir(), 'dinoverse-name-')), 'name.wav');
  const text = argValue('text', creature.name);
  execFileSync('espeak-ng', ['-v', 'en-gb', '-s', '100', '-p', '45', '-w', source, text]);
}

execFileSync('ffmpeg', [
  '-y',
  '-loglevel',
  'error',
  '-i',
  source,
  '-af',
  'silenceremove=start_periods=1:start_threshold=-50dB,areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,loudnorm',
  '-ac',
  '1',
  '-ar',
  '22050',
  '-b:a',
  '48k',
  output,
]);

const bytes = statSync(output).size;
if (bytes > MAX_NAME_AUDIO_BYTES) {
  console.error(`✖ ${relative} is ${bytes} bytes; name audio must be under 100 KB.`);
  process.exit(1);
}

creature.pronunciation = { ...creature.pronunciation, audio: relative };
writeFileSync(creaturePath, `${JSON.stringify(creature, null, 2)}\n`);

const creditsPath = join(dataDir, 'credits.json');
const credits = JSON.parse(readFileSync(creditsPath, 'utf8')) as Record<string, unknown>[];
const creditId = `dinoverse-${id}-name-audio`;
const credit = {
  id: creditId,
  title: `${creature.name}: name pronunciation`,
  author,
  licence: 'CC0 1.0',
  modifications: from
    ? 'Trimmed, levelled and encoded as mono MP3 by scripts/make-name-audio.ts.'
    : 'Synthesised with espeak-ng at a slow rate, then trimmed, levelled and encoded as mono MP3 by scripts/make-name-audio.ts. Replace with a family recording when one is made.',
  selfMade: true,
  files: [relative],
};
const index = credits.findIndex((entry) => entry.id === creditId);
if (index >= 0) credits[index] = credit;
else credits.push(credit);
writeFileSync(creditsPath, `${JSON.stringify(credits, null, 2)}\n`);

console.log(`✔ Wrote public/${relative} (${(bytes / 1024).toFixed(1)} KB) and its Credit.`);
