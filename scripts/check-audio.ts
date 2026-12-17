/**
 * CI gate 6: audio files are small and CC0 or self-made (PRD A5, #93).
 * Every file under public/audio/ must be under 200 KB (name recordings under 100 KB) and be
 * listed by a Credit whose licence is CC0 or that has "selfMade": true.
 * Usage: npm run check:audio [-- --data <dir> --public <dir>]
 */
import { resolve } from 'node:path';
import { argValue } from './lib/args.ts';
import { checkAudio } from './lib/audio.ts';
import { formatError, validateContent } from './lib/content.ts';

const dataDir = resolve(argValue('data', 'src/data'));
const publicDir = resolve(argValue('public', 'public'));
const { errors, content } = validateContent(dataDir);
if (errors.length > 0) {
  console.error('✖ Content is invalid, so audio cannot be checked. Run npm run validate:content.');
  for (const error of errors) console.error(`  ${formatError(error)}`);
  process.exit(1);
}

const { checked, problems } = checkAudio(publicDir, content);
if (problems.length > 0) {
  console.error(`✖ ${problems.length} audio problem(s):`);
  for (const { file, problem } of problems) console.error(`  public/${file} ${problem}`);
  process.exit(1);
}

console.log(
  `✔ ${checked.length} audio file(s) are small and CC0 or self-made, with their Credits.`,
);
