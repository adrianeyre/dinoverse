/**
 * CI gate 3: each AR GLB is within ±5% of its Creature's size.lengthM, with its feet on y = 0.
 * Every Hero set Creature has a Life AR model, and each AR file is under 5 MB, has at most 100k
 * triangles and uses no extension platform viewers can't read (#92). It also prints how long each
 * Creature will be at Table-top size, for checking in AR (#87).
 * Usage: npm run check:ar-scale [-- --data <dir> --public <dir>]
 */
import { resolve } from 'node:path';
import { argValue } from './lib/args.ts';
import { checkArScale } from './lib/ar-scale.ts';
import { formatError, validateContent } from './lib/content.ts';

const dataDir = resolve(argValue('data', 'src/data'));
const publicDir = resolve(argValue('public', 'public'));
const { errors, content } = validateContent(dataDir);
if (errors.length > 0) {
  console.error(
    '✖ Content is invalid, so AR scale cannot be checked. Run npm run validate:content.',
  );
  for (const error of errors) console.error(`  ${formatError(error)}`);
  process.exit(1);
}

const results = await checkArScale(publicDir, content);
const failures = results.filter((result) => result.problems.length > 0);
for (const result of results) {
  const label = `${result.creature} (${result.view})`;
  if (result.problems.length === 0) {
    console.log(
      `✔ ${label}: expected ${result.expectedM} m, measured ${result.measuredM?.toFixed(2)} m (${result.differencePct?.toFixed(1)}%); ` +
        `Table-top size ${((result.tableTopM ?? 0) * 100).toFixed(0)} cm (scale ${result.tableTopScale.toFixed(4)}); ` +
        `${((result.bytes ?? 0) / 1e6).toFixed(2)} MB, ${result.triangles} triangles, ` +
        `${result.animations} animation(s), extensions: ${result.extensions?.join(', ') || 'none'}`,
    );
  } else {
    for (const problem of result.problems) {
      if (!result.file) {
        console.error(`✖ ${label}: ${problem}`);
        continue;
      }
      console.error(
        `✖ ${label}: expected ${result.expectedM} m, measured ${result.measuredM?.toFixed(2) ?? '?'} m, ` +
          `difference ${result.differencePct?.toFixed(1) ?? '?'}%: ${problem}`,
      );
    }
  }
}
if (failures.length > 0) process.exit(1);
console.log(
  `✔ AR scale and file check passed for ${results.length} AR model(s), and every Hero set Creature has one.`,
);
