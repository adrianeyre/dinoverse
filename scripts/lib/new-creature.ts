/**
 * Builds the starting files for a new Creature (docs/adding-a-creature.md, PRD §18).
 *
 * The Creature entry is deliberately incomplete: text fields are empty, sizes are 0 and the facts
 * lists are empty, so `npm run validate:content` lists exactly what is left to fill in. Nothing
 * here passes the gates by accident.
 */

export interface NewCreatureOptions {
  /** Kebab-case id, also the file name: `allosaurus` makes `src/data/creatures/allosaurus.json`. */
  id: string;
  /** Scientific name as shown on cards, for example `Allosaurus`. */
  name: string;
  /** Short name for quiz ids, for example `allo` makes `q-allo-001`. */
  short: string;
  /** Credit id for the Life model, for example `pusztaiandras-allosaurus`. */
  lifeCredit: string;
  /** Sketchfab uid of the Life model, if it came from Sketchfab or Objaverse. */
  sketchfabUid?: string;
  /** Model author as shown on Sketchfab, for example `PAndras (PusztaiAndras)`. */
  author?: string;
  /** Licence as written in credits.json, for example `CC BY 4.0` or `CC0 1.0`. */
  licence?: string;
}

const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function checkOptions(options: NewCreatureOptions): string[] {
  const problems: string[] = [];
  if (!ID.test(options.id)) problems.push('--id must be lower-case kebab-case, like allosaurus');
  if (!options.name.trim()) problems.push('--name is required, like Allosaurus');
  if (!ID.test(options.short)) problems.push('--short must be lower-case, like allo');
  if (!ID.test(options.lifeCredit)) problems.push('--credit must be lower-case kebab-case');
  if (options.sketchfabUid && !/^[0-9a-f]{32}$/.test(options.sketchfabUid)) {
    problems.push('--uid must be a 32-character Sketchfab uid');
  }
  return problems;
}

/** The file names every part of the pipeline expects for this Creature. */
export function plannedFiles(id: string) {
  return {
    entry: `src/data/creatures/${id}.json`,
    life: `models/${id}-life.glb`,
    lod: `models/${id}-life-lod.glb`,
    ar: `models/ar/${id}-life-ar.glb`,
    print: `models/print/${id}-life.stl`,
    image: `images/creatures/${id}.svg`,
    footprint: `images/footprints/${id}.svg`,
    thumbnail: `images/thumbnails/${id}.webp`,
    colouring: `images/colouring/${id}.svg`,
    nameAudio: `audio/names/${id}.mp3`,
  };
}

export function creatureEntry(options: NewCreatureOptions) {
  const files = plannedFiles(options.id);
  return {
    id: options.id,
    name: options.name,
    pronunciation: { text: '' },
    meaning: '',
    group: 'dinosaur',
    diet: 'carnivore',
    period: '',
    mya: { from: 0, to: 0 },
    regions: [],
    size: { lengthM: 0, heightM: 0, weightKg: 0 },
    stats: { speedKph: 0, biteForce: 0, armour: 0 },
    facts: { easy: [], expert: [] },
    confidence: { colour: 'unknown', sound: 'speculative' },
    image: { file: files.image, alt: '', credit: `dinoverse-${options.id}-image` },
    models: {
      life: { file: files.life, lod: files.lod, credit: options.lifeCredit },
    },
    hotspots: [],
    quiz: [1, 2, 3].map((n) => `q-${options.short}-00${n}`),
    tags: [],
    ar: {
      life: { glb: files.ar },
      notes: '',
    },
  };
}

/** A Credit as written to credits.json (see creditSchema in src/data/schema.ts). */
export interface CreditDraft {
  id: string;
  title: string;
  author: string;
  sourceUrl?: string;
  licence: string;
  modifications: string;
  selfMade?: boolean;
  files: string[];
}

export function creditEntries(options: NewCreatureOptions): CreditDraft[] {
  const files = plannedFiles(options.id);
  return [
    {
      id: options.lifeCredit,
      // Fill in as "<model title on Sketchfab> (used for the <name> Life view)".
      title: '',
      author: options.author ?? '',
      ...(options.sketchfabUid
        ? { sourceUrl: `https://sketchfab.com/3d-models/${options.sketchfabUid}` }
        : {}),
      licence: options.licence ?? '',
      modifications: '',
      files: [],
    },
    {
      id: `dinoverse-${options.id}-image`,
      title: `${options.name} side-on drawing`,
      author: 'Dinoverse project',
      licence: 'CC0 1.0',
      modifications: 'None.',
      selfMade: true,
      files: [files.image],
    },
  ];
}
