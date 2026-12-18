/**
 * Starts a new Creature (docs/adding-a-creature.md): writes src/data/creatures/<id>.json and adds
 * two Credits to credits.json (the Life model, still to be filled in, and the self-made drawing).
 * The entry is deliberately incomplete, so `npm run validate:content` lists what is left to do.
 *
 * Usage:
 *   npm run new:creature -- --id allosaurus --name Allosaurus --short allo \
 *     --credit pusztaiandras-allosaurus --uid 6c5142e093a147bdb86e0eeb837b476c \
 *     --author "PAndras (PusztaiAndras)" --licence "CC BY 4.0"
 *
 * It never overwrites an existing entry or Credit.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { argValue } from './lib/args.ts';
import {
  checkOptions,
  creatureEntry,
  creditEntries,
  plannedFiles,
  type NewCreatureOptions,
} from './lib/new-creature.ts';

const id = argValue('id', '');
const options: NewCreatureOptions = {
  id,
  name: argValue('name', ''),
  short: argValue('short', id),
  lifeCredit: argValue('credit', ''),
  sketchfabUid: argValue('uid', '') || undefined,
  author: argValue('author', '') || undefined,
  licence: argValue('licence', '') || undefined,
};
const problems = checkOptions(options);
if (problems.length > 0) {
  for (const problem of problems) console.error(`✖ ${problem}`);
  process.exit(1);
}

const files = plannedFiles(id);
const entryPath = resolve(files.entry);
if (existsSync(entryPath)) {
  console.error(`✖ ${files.entry} already exists; edit it instead.`);
  process.exit(1);
}

const creditsPath = resolve('src/data/credits.json');
const credits = JSON.parse(readFileSync(creditsPath, 'utf8')) as { id: string }[];
const added: string[] = [];
for (const credit of creditEntries(options)) {
  if (credits.some((entry) => entry.id === credit.id)) {
    console.log(`• Credit "${credit.id}" already exists; left as it is.`);
    continue;
  }
  credits.push(credit);
  added.push(credit.id);
}
writeFileSync(entryPath, `${JSON.stringify(creatureEntry(options), null, 2)}\n`);
writeFileSync(creditsPath, `${JSON.stringify(credits, null, 2)}\n`);

console.log(`✔ Wrote ${files.entry}${added.length ? ` and Credits ${added.join(', ')}` : ''}.`);
console.log('Files the rest of the guide makes (paths under public/):');
for (const [key, path] of Object.entries(files)) {
  if (key !== 'entry') console.log(`  ${key.padEnd(10)} ${path}`);
}
console.log('Next: fill in the entry, then run npm run validate:content to see what is missing.');
