/**
 * Loads and validates every content file under a data directory (CI gate 1, ADR 0005).
 * Every error names the file, the entry id and the failing field.
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, relative, basename } from 'node:path';
import type { z } from 'zod';
import {
  badgesFileSchema,
  creatureSchema,
  creditsFileSchema,
  periodsFileSchema,
  questionsFileSchema,
  regionsFileSchema,
  statementsFileSchema,
  volcanoTypesFileSchema,
  type Creature,
  type Credit,
  type Period,
  type Question,
  type Region,
  type Statement,
  type VolcanoType,
} from '../../src/data/schema.ts';

export interface ContentError {
  file: string;
  id: string;
  field: string;
  message: string;
}

export interface LoadedContent {
  creatures: { file: string; creature: Creature }[];
  questions: Question[];
  credits: Credit[];
  periods: Period[];
  regions: Region[];
  statements: Statement[];
  volcanoTypes: VolcanoType[];
}

export const formatError = (error: ContentError) =>
  `${error.file} [${error.id}] ${error.field || '(root)'}: ${error.message}`;

const formatPath = (path: PropertyKey[]) =>
  path.reduce<string>((out, key) => {
    if (typeof key === 'number') return `${out}[${key}]`;
    return out ? `${out}.${String(key)}` : String(key);
  }, '');

function readJson(path: string, display: string, errors: ContentError[]): unknown {
  if (!existsSync(path)) {
    errors.push({ file: display, id: '-', field: '', message: 'file is missing' });
    return undefined;
  }
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (cause) {
    errors.push({
      file: display,
      id: '-',
      field: '',
      message: `is not valid JSON (${(cause as Error).message})`,
    });
    return undefined;
  }
}

const entryId = (raw: unknown, index: number) => {
  const item = Array.isArray(raw) ? raw[index] : raw;
  if (item && typeof item === 'object' && 'id' in item && typeof item.id === 'string') {
    return item.id;
  }
  return Array.isArray(raw) ? `#${index}` : '-';
};

/** Validates an array file such as questions.json; returns the parsed data when valid. */
function validateArrayFile<T extends z.ZodType>(
  schema: T,
  raw: unknown,
  display: string,
  errors: ContentError[],
): z.infer<T> | undefined {
  if (raw === undefined) return undefined;
  const result = schema.safeParse(raw);
  if (result.success) {
    const items = result.data as { id: string }[];
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (seen.has(item.id)) {
        errors.push({
          file: display,
          id: item.id,
          field: `[${index}].id`,
          message: 'duplicate id',
        });
      }
      seen.add(item.id);
    });
    return result.data;
  }
  for (const issue of result.error.issues) {
    const [index, ...rest] = issue.path;
    const isItem = typeof index === 'number';
    errors.push({
      file: display,
      id: isItem ? entryId(raw, index) : '-',
      field: isItem ? formatPath(rest) : formatPath(issue.path),
      message: issue.message,
    });
  }
  return undefined;
}

/**
 * @param publicDir when given, files that content points at (question pictures) must exist there.
 */
export function validateContent(dataDir: string, rootDir = process.cwd(), publicDir?: string) {
  const errors: ContentError[] = [];
  const display = (path: string) => relative(rootDir, path) || path;

  const creatures: LoadedContent['creatures'] = [];
  const creaturesDir = join(dataDir, 'creatures');
  const creatureFiles = existsSync(creaturesDir)
    ? readdirSync(creaturesDir)
        .filter((name) => name.endsWith('.json'))
        .sort()
    : [];
  if (creatureFiles.length === 0) {
    errors.push({
      file: display(creaturesDir),
      id: '-',
      field: '',
      message: 'no Creature entries found',
    });
  }
  for (const name of creatureFiles) {
    const path = join(creaturesDir, name);
    const file = display(path);
    const raw = readJson(path, file, errors);
    if (raw === undefined) continue;
    const result = creatureSchema.safeParse(raw);
    if (!result.success) {
      for (const issue of result.error.issues) {
        errors.push({
          file,
          id: entryId(raw, 0),
          field: formatPath(issue.path),
          message: issue.message,
        });
      }
      continue;
    }
    const creature = result.data;
    if (`${creature.id}.json` !== name) {
      errors.push({
        file,
        id: creature.id,
        field: 'id',
        message: `must match the file name (${basename(name, '.json')})`,
      });
    }
    creatures.push({ file, creature });
  }

  const load = <T extends z.ZodType>(schema: T, fileName: string) => {
    const path = join(dataDir, fileName);
    return validateArrayFile(schema, readJson(path, display(path), errors), display(path), errors);
  };
  const questions = load(questionsFileSchema, 'questions.json') ?? [];
  const credits = load(creditsFileSchema, 'credits.json') ?? [];
  load(badgesFileSchema, 'badges.json');
  const periods = load(periodsFileSchema, 'periods.json') ?? [];
  const regions = load(regionsFileSchema, 'regions.json') ?? [];
  const statements = load(statementsFileSchema, 'statements.json') ?? [];
  const volcanoTypes = load(volcanoTypesFileSchema, 'volcano-types.json') ?? [];

  // Cross-references between files.
  const creatureIds = new Set(creatures.map(({ creature }) => creature.id));
  const questionIds = new Set(questions.map((question) => question.id));
  const periodNames = new Set(periods.map((period) => period.name));
  const regionNames = new Set(regions.map((region) => region.name));
  const seenCreatures = new Set<string>();

  for (const { file, creature } of creatures) {
    if (seenCreatures.has(creature.id)) {
      errors.push({ file, id: creature.id, field: 'id', message: 'duplicate Creature id' });
    }
    seenCreatures.add(creature.id);
    creature.quiz.forEach((questionId, index) => {
      if (questions.length && !questionIds.has(questionId)) {
        errors.push({
          file,
          id: creature.id,
          field: `quiz[${index}]`,
          message: `question "${questionId}" is not in questions.json`,
        });
      }
    });
    if (periods.length && !periodNames.has(creature.period)) {
      errors.push({
        file,
        id: creature.id,
        field: 'period',
        message: `"${creature.period}" is not a period name in periods.json`,
      });
    }
    creature.regions.forEach((region, index) => {
      if (regions.length && !regionNames.has(region)) {
        errors.push({
          file,
          id: creature.id,
          field: `regions[${index}]`,
          message: `"${region}" is not a region name in regions.json`,
        });
      }
    });
  }
  const questionsFile = display(join(dataDir, 'questions.json'));
  questions.forEach((question) => {
    question.creatures.forEach((creatureId, index) => {
      if (creatures.length && !creatureIds.has(creatureId)) {
        errors.push({
          file: questionsFile,
          id: question.id,
          field: `creatures[${index}]`,
          message: `Creature "${creatureId}" does not exist`,
        });
      }
    });
  });

  const statementsFile = display(join(dataDir, 'statements.json'));
  statements.forEach((statement) => {
    statement.creatures.forEach((creatureId, index) => {
      if (creatures.length && !creatureIds.has(creatureId)) {
        errors.push({
          file: statementsFile,
          id: statement.id,
          field: `creatures[${index}]`,
          message: `Creature "${creatureId}" does not exist`,
        });
      }
    });
  });

  // Picture questions (Q2): every picture has a Credit that lists its file, and the file exists.
  const creditsById = new Map(credits.map((credit) => [credit.id, credit]));
  questions.forEach((question) => {
    const pictures = [
      ...(question.picture ? [['picture', question.picture] as const] : []),
      ...(question.optionPictures ?? []).map(
        (picture, index) => [`optionPictures[${index}]`, picture] as const,
      ),
    ];
    for (const [field, picture] of pictures) {
      const credit = creditsById.get(picture.credit);
      if (credits.length && !credit) {
        errors.push({
          file: questionsFile,
          id: question.id,
          field: `${field}.credit`,
          message: `Credit "${picture.credit}" is not in credits.json`,
        });
      } else if (credit && !credit.files.includes(picture.file)) {
        errors.push({
          file: questionsFile,
          id: question.id,
          field: `${field}.file`,
          message: `Credit "${picture.credit}" does not list ${picture.file}`,
        });
      }
      if (publicDir && !existsSync(join(publicDir, picture.file))) {
        errors.push({
          file: questionsFile,
          id: question.id,
          field: `${field}.file`,
          message: `public/${picture.file} does not exist`,
        });
      }
    }
  });

  // Footprints (G3, G5, G7): each has a Credit that lists its file, and the file exists.
  for (const { file, creature } of creatures) {
    const footprint = creature.footprint;
    if (!footprint) continue;
    const credit = creditsById.get(footprint.credit);
    if (credits.length && !credit) {
      errors.push({
        file,
        id: creature.id,
        field: 'footprint.credit',
        message: `Credit "${footprint.credit}" is not in credits.json`,
      });
    } else if (credit && !credit.files.includes(footprint.file)) {
      errors.push({
        file,
        id: creature.id,
        field: 'footprint.file',
        message: `Credit "${footprint.credit}" does not list ${footprint.file}`,
      });
    }
    if (publicDir && !existsSync(join(publicDir, footprint.file))) {
      errors.push({
        file,
        id: creature.id,
        field: 'footprint.file',
        message: `public/${footprint.file} does not exist`,
      });
    }
  }

  const content: LoadedContent = {
    creatures,
    questions,
    credits,
    periods,
    regions,
    statements,
    volcanoTypes,
  };
  return { errors, content };
}
