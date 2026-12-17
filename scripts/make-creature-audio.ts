/**
 * Makes a Creature's self-made call and footsteps (PRD A1, A5) as small mono MP3s under
 * public/audio/creatures/, and records them in the Creature entry (`sounds`) and credits.json.
 *
 * Usage:
 *   npm run audio:sounds -- --id tyrannosaurus-rex
 *   npm run audio:sounds -- --all
 *
 * The sounds are synthesised from oscillators and seeded noise (scripts/lib/synth.ts), using
 * the recipes in scripts/lib/creature-sounds.ts, so they are self-made and released as CC0.
 * Needs ffmpeg. Every file must stay under 200 KB (npm run check:audio).
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { argValue } from './lib/args.ts';
import { MAX_AUDIO_BYTES } from './lib/audio.ts';
import { CREATURE_SOUNDS, renderCall, renderFootsteps } from './lib/creature-sounds.ts';
import { writeMp3 } from './lib/synth.ts';

const BITRATE_KBPS = 48;
const dataDir = resolve('src/data');
const ids = process.argv.includes('--all') ? Object.keys(CREATURE_SOUNDS) : [argValue('id', '')];
if (!ids[0]) {
  console.error('✖ Pass --id <creature-id> or --all');
  process.exit(1);
}

const creditsPath = join(dataDir, 'credits.json');
const credits = JSON.parse(readFileSync(creditsPath, 'utf8')) as Record<string, unknown>[];
mkdirSync(resolve('public/audio/creatures'), { recursive: true });

for (const id of ids) {
  const recipe = CREATURE_SOUNDS[id];
  if (!recipe) {
    console.error(`✖ No sound recipe for "${id}". Add one to scripts/lib/creature-sounds.ts.`);
    process.exit(1);
  }
  const creaturePath = join(dataDir, 'creatures', `${id}.json`);
  const creature = JSON.parse(readFileSync(creaturePath, 'utf8'));
  const creditId = `dinoverse-${id}-sounds`;
  const files = {
    call: `audio/creatures/${id}-call.mp3`,
    footsteps: `audio/creatures/${id}-footsteps.mp3`,
  };

  writeMp3(renderCall(id, recipe.call), resolve('public', files.call), BITRATE_KBPS);
  writeMp3(renderFootsteps(id, recipe.footsteps), resolve('public', files.footsteps), BITRATE_KBPS);
  for (const file of Object.values(files)) {
    const bytes = statSync(resolve('public', file)).size;
    if (bytes >= MAX_AUDIO_BYTES) {
      console.error(`✖ public/${file} is ${bytes} bytes; audio must be under 200 KB.`);
      process.exit(1);
    }
    console.log(`✔ Wrote public/${file} (${(bytes / 1024).toFixed(1)} KB)`);
  }

  creature.sounds = {
    call: { file: files.call, description: recipe.call.description, credit: creditId },
    footsteps: {
      file: files.footsteps,
      description: recipe.footsteps.description,
      credit: creditId,
    },
  };
  writeFileSync(creaturePath, `${JSON.stringify(creature, null, 2)}\n`);

  const credit = {
    id: creditId,
    title: `${creature.name}: call and footsteps (a guess)`,
    author: 'Dinoverse project',
    licence: 'CC0 1.0',
    modifications:
      'Synthesised from oscillators and noise by scripts/make-creature-audio.ts, then encoded as mono MP3. Nobody knows what it really sounded like.',
    selfMade: true,
    files: [files.call, files.footsteps],
  };
  const index = credits.findIndex((entry) => entry.id === creditId);
  if (index >= 0) credits[index] = credit;
  else credits.push(credit);
}

writeFileSync(creditsPath, `${JSON.stringify(credits, null, 2)}\n`);
// Keep the JSON in the repo's house style.
execFileSync('npx', [
  'prettier',
  '--write',
  '--log-level',
  'warn',
  creditsPath,
  ...ids.map((id) => join(dataDir, 'creatures', `${id}.json`)),
]);
console.log(`✔ Updated ${ids.length} Creature(s) and their Credits.`);
