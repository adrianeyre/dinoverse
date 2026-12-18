/**
 * Finds candidate source models for a Creature and checks their licences against the public
 * Sketchfab API (docs/adding-a-creature.md, PRD §10.1–10.2). It only reads metadata: it never
 * downloads a model.
 *
 * Usage:
 *   npm run models:find -- --q allosaurus [--paths <object-paths.json.gz>]
 *       Lists CC BY and CC0 models matching the search. With --paths (the Objaverse 1.0 index,
 *       downloaded into its own folder outside the repo) it also says which are in Objaverse
 *       and prints the download path for each.
 *   npm run models:find -- --uid 6c5142e093a147bdb86e0eeb837b476c [--paths <file>]
 *       Shows one model's licence, author, tags and description, with warnings.
 *
 * Warnings: NoAI tag, NonCommercial / NoDerivatives / ShareAlike licences, and names or tags
 * that suggest a game or film rip. A warning means "a human looks before use", not "fine".
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { argValue } from '../lib/args.ts';

const API = 'https://api.sketchfab.com/v3';
const ALLOWED = new Set(['by', 'cc0']);
const RIP_WORDS =
  /\b(jurassic ?(park|world)|jwe|ark|isle|primal|dino crisis|turok|game ?rip|ripped|extracted|fortnite|roblox|lego)\b/i;

interface Model {
  uid: string;
  name: string;
  user: { username: string; displayName?: string };
  license?: { slug?: string; label: string; url?: string } | null;
  tags?: { name: string }[];
  faceCount?: number;
  animationCount?: number;
  publishedAt?: string;
  isDownloadable?: boolean;
  description?: string;
}

const pathsFile = argValue('paths', '');
let objaverse: Record<string, string> | undefined;
if (pathsFile) {
  objaverse = JSON.parse(gunzipSync(readFileSync(pathsFile)).toString('utf8')) as Record<
    string,
    string
  >;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return (await response.json()) as T;
}

function warnings(model: Model): string[] {
  const out: string[] = [];
  // The model page gives a slug; search results only give the label.
  const label = model.license?.label ?? '';
  const slug =
    model.license?.slug ??
    (label === 'CC Attribution' ? 'by' : label === 'CC0 Public Domain' ? 'cc0' : label);
  if (!ALLOWED.has(slug))
    out.push(`licence "${model.license?.label ?? 'none'}" is not CC BY or CC0`);
  const tags = (model.tags ?? []).map((tag) => tag.name.toLowerCase());
  if (tags.some((tag) => tag.replace(/[^a-z]/g, '') === 'noai')) out.push('NoAI tag: do not use');
  const words = `${model.name} ${tags.join(' ')}`;
  const rip = words.match(RIP_WORDS);
  if (rip) out.push(`mentions "${rip[0]}": check it is the author's own work, not a rip`);
  return out;
}

function objaversePath(uid: string) {
  if (!objaverse) return '';
  const path = objaverse[uid];
  return path
    ? `https://huggingface.co/datasets/allenai/objaverse/resolve/main/${path}`
    : 'not in Objaverse 1.0';
}

const uid = argValue('uid', '');
const query = argValue('q', '');

if (uid) {
  const model = await getJson<Model>(`${API}/models/${uid}`);
  console.log(`${model.name}  (uid ${model.uid})`);
  console.log(`  author:      ${model.user.displayName ?? ''} (${model.user.username})`);
  console.log(`  licence:     ${model.license?.label ?? 'none'} ${model.license?.url ?? ''}`);
  console.log(`  page:        https://sketchfab.com/3d-models/${model.uid}`);
  console.log(`  published:   ${model.publishedAt?.slice(0, 10) ?? '?'}`);
  console.log(`  triangles:   ${model.faceCount ?? '?'}, animations: ${model.animationCount ?? 0}`);
  console.log(`  tags:        ${(model.tags ?? []).map((tag) => tag.name).join(', ')}`);
  console.log(
    `  description: ${(model.description ?? '').replace(/\s+/g, ' ').slice(0, 300) || '(none)'}`,
  );
  if (objaverse) console.log(`  objaverse:   ${objaversePath(model.uid)}`);
  const problems = warnings(model);
  for (const problem of problems) console.log(`  ⚠ ${problem}`);
  if (problems.length === 0) console.log('  ✔ no warnings (still look at the page yourself)');
} else if (query) {
  for (const licence of ALLOWED) {
    const search = await getJson<{ results: Model[] }>(
      `${API}/search?type=models&q=${encodeURIComponent(query)}&license=${licence}&count=24`,
    );
    for (const model of search.results) {
      const problems = warnings(model);
      const where = objaverse ? `  ${objaverse[model.uid] ? 'OBJAVERSE' : '-'}` : '';
      console.log(
        `${licence.padEnd(3)} ${model.uid}  ${model.name.slice(0, 40).padEnd(40)}  ${model.user.username.padEnd(20)} ` +
          `${String(model.faceCount ?? '?').padStart(8)} tris  ${model.publishedAt?.slice(0, 10) ?? ''}${where}` +
          (problems.length ? `  ⚠ ${problems.join('; ')}` : ''),
      );
    }
  }
} else {
  console.error('✖ Pass --q <search words> or --uid <sketchfab uid>');
  process.exit(1);
}
