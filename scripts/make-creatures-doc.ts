/**
 * Writes docs/guide/creatures.md: a gallery of every Creature with its 3D-rendered card picture
 * (public/images/thumbnails/<id>.webp, made by `npm run thumbnails`) and the facts from its
 * content file, grouped by the period it lived in, oldest first.
 *
 * Usage: npm run creatures-doc
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { Creature, Period } from '../src/data/schema.ts';

const dataDir = resolve('src/data');
const outPath = resolve('docs/guide/creatures.md');
/** From docs/guide/ back to the repository root, so image links work on GitHub. */
const toRoot = '../..';

const periods = JSON.parse(readFileSync(join(dataDir, 'periods.json'), 'utf8')) as Period[];
const creatures = readdirSync(join(dataDir, 'creatures'))
  .filter((name) => name.endsWith('.json'))
  .map((name) => JSON.parse(readFileSync(join(dataDir, 'creatures', name), 'utf8')) as Creature)
  .sort((a, b) => a.name.localeCompare(b.name));

/** GitHub's heading anchor: lower case, punctuation dropped, spaces to hyphens. */
const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .replace(/ /g, '-');

const number = (value: number) => value.toLocaleString('en-GB', { maximumFractionDigits: 2 });
const weight = (kg: number) => (kg >= 1000 ? `${number(kg / 1000)} tonnes` : `${number(kg)} kg`);
const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const list = (items: string[]) =>
  items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items.at(-1)}` : (items[0] ?? '');

const periodNames = periods.map((period) => period.name);
const used = [...new Set(creatures.map((creature) => creature.period))].sort((a, b) => {
  const indexA = periodNames.indexOf(a);
  const indexB = periodNames.indexOf(b);
  return (indexA < 0 ? Infinity : indexA) - (indexB < 0 ? Infinity : indexB);
});

const missing: string[] = [];

const entry = (creature: Creature) => {
  const lines = [`### ${creature.name}`, ''];
  if (creature.thumbnail && existsSync(resolve('public', creature.thumbnail))) {
    lines.push(
      `<img src="${toRoot}/public/${creature.thumbnail}" alt="The 3D model of ${creature.name}" width="480">`,
      '',
    );
  } else {
    missing.push(creature.id);
    lines.push('_No 3D picture yet._', '');
  }
  const { size, mya } = creature;
  const rows: [string, string][] = [
    ...(creature.nickname ? [['Nickname', creature.nickname] as [string, string]] : []),
    ['Say it', creature.pronunciation.text],
    ['Name means', creature.meaning],
    ['Group', capitalise(creature.group)],
    ['Diet', capitalise(creature.diet)],
    [
      'When it lived',
      `${creature.period}, ${number(mya.from)} to ${number(mya.to)} million years ago`,
    ],
    [
      'Size',
      `${number(size.lengthM)} m long, ${number(size.heightM)} m tall, about ${weight(size.weightKg)}`,
    ],
    ['Fossils found in', list(creature.regions)],
  ];
  lines.push('| | |', '| --- | --- |', ...rows.map(([key, value]) => `| **${key}** | ${value} |`));
  lines.push('', ...creature.facts.easy.map((fact) => `- ${fact}`), '');
  lines.push(`[Back to the contents](#contents)`, '');
  return lines.join('\n');
};

const contents = used.map((period) => {
  const names = creatures
    .filter((creature) => creature.period === period)
    .map((creature) => `[${creature.name}](#${slug(creature.name)})`);
  return `- **[${period}](#${slug(period)})** (${names.length}): ${names.join(', ')}`;
});

const sections = used.map((period) => {
  const here = creatures.filter((creature) => creature.period === period);
  const info = periods.find((entry) => entry.name === period);
  const span = info ? ` (${number(info.fromMya)} to ${number(info.toMya)} million years ago)` : '';
  return [
    `## ${period}`,
    '',
    `${here.length} ${here.length === 1 ? 'Creature' : 'Creatures'}${span}.`,
    '',
    ...here.map(entry),
  ].join('\n');
});

const doc = [
  '# Creature gallery',
  '',
  '[Back to the README](../../README.md)',
  '',
  `Every one of the ${creatures.length} Creatures in Dinoverse, with the picture rendered from its 3D Life model and the facts from its content file in \`src/data/creatures/\`. They are grouped by the period they lived in, oldest first, and listed A to Z within each period.`,
  '',
  '> This page is generated. Do not edit it by hand: change the content, then run `npm run creatures-doc` ([`scripts/make-creatures-doc.ts`](../../scripts/make-creatures-doc.ts)). The pictures are the card thumbnails made by `npm run thumbnails`.',
  '',
  '## Contents',
  '',
  ...contents,
  '',
  ...sections,
].join('\n');

writeFileSync(outPath, `${doc.trimEnd()}\n`);
console.log(`Wrote ${outPath} with ${creatures.length} Creatures.`);
if (missing.length) console.warn(`No thumbnail for: ${missing.join(', ')}`);
