/**
 * CI gate 1: content schema validation (PRD §9.2b, ADR 0005).
 * Usage: npm run validate:content [-- --data <dir> --public <dir>]
 */
import { resolve } from 'node:path';
import { argValue } from './lib/args.ts';
import { formatError, validateContent } from './lib/content.ts';

const dataDir = resolve(argValue('data', 'src/data'));
const publicDir = resolve(argValue('public', 'public'));
const { errors, content } = validateContent(dataDir, process.cwd(), publicDir);

if (errors.length > 0) {
  console.error(`✖ Content validation failed with ${errors.length} error(s):`);
  for (const error of errors) console.error(`  ${formatError(error)}`);
  process.exit(1);
}

console.log(
  `✔ Content is valid: ${content.creatures.length} Creature(s), ${content.questions.length} question(s), ${content.credits.length} Credit(s).`,
);
