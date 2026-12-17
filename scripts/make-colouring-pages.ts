/**
 * Makes a colouring page for every Creature from its self-made drawing (PRD C4) and writes it to
 * public/images/colouring/<id>.svg. Each page is added to the "Colouring pages" Credit in
 * credits.json, which says it is derived from the Dinoverse drawings.
 *
 * Usage: npm run colouring [-- --id stegosaurus]
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { format } from 'prettier';
import { argValue } from './lib/args.ts';
import { colouringSvg } from './lib/colouring.ts';

const CREDIT_ID = 'dinoverse-colouring-pages';
const dataDir = resolve('src/data');
const publicDir = resolve('public');
const outDir = join(publicDir, 'images/colouring');
const only = argValue('id', '');
mkdirSync(outDir, { recursive: true });

const { window } = new JSDOM('');
const dom = {
  parse: (text: string) => new window.DOMParser().parseFromString(text, 'image/svg+xml'),
  serialise: (node: Node) => new window.XMLSerializer().serializeToString(node),
};

interface CreatureEntry {
  id: string;
  name: string;
  image: { file: string; credit: string };
}
interface CreditEntry {
  id: string;
  files: string[];
  [key: string]: unknown;
}

const creatures = readdirSync(join(dataDir, 'creatures'))
  .filter((file) => file.endsWith('.json'))
  .map(
    (file) => JSON.parse(readFileSync(join(dataDir, 'creatures', file), 'utf8')) as CreatureEntry,
  )
  .filter((creature) => !only || creature.id === only);

const creditsPath = join(dataDir, 'credits.json');
const credits = JSON.parse(readFileSync(creditsPath, 'utf8')) as CreditEntry[];
let credit = credits.find((entry) => entry.id === CREDIT_ID);
if (!credit) {
  credit = {
    id: CREDIT_ID,
    title: 'Colouring pages',
    author: 'Dinoverse project',
    licence: 'CC0 1.0',
    modifications:
      'Made by scripts/make-colouring-pages.ts from the self-made Dinoverse Creature drawings: backdrop and ground removed, white fills and thicker black outlines.',
    selfMade: true,
    files: [],
  };
  credits.push(credit);
}

for (const creature of creatures) {
  if (!creature.image.file.endsWith('.svg')) {
    console.warn(`- ${creature.id}: its drawing is not an SVG, so it has no colouring page.`);
    continue;
  }
  const source = readFileSync(join(publicDir, creature.image.file), 'utf8');
  const file = `images/colouring/${creature.id}.svg`;
  writeFileSync(join(publicDir, file), colouringSvg(source, creature.name, dom));
  if (!credit.files.includes(file)) credit.files.push(file);
  console.log(`✔ public/${file}`);
}

credit.files.sort();
// Prettier keeps credits.json in the house style (short arrays on one line).
writeFileSync(creditsPath, await format(JSON.stringify(credits), { filepath: creditsPath }));
