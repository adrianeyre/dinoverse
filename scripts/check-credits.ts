/**
 * CI gate 2: credit coverage.
 * Usage: npm run check:credits [-- --data <dir> --public <dir>]
 */
import { resolve } from 'node:path';
import { argValue } from './lib/args.ts';
import { formatError, validateContent } from './lib/content.ts';
import { checkCredits, creditReportOk } from './lib/credits.ts';

const dataDir = resolve(argValue('data', 'src/data'));
const publicDir = resolve(argValue('public', 'public'));
const { errors, content } = validateContent(dataDir);
if (errors.length > 0) {
  console.error(
    '✖ Content is invalid, so Credits cannot be checked. Run npm run validate:content.',
  );
  for (const error of errors) console.error(`  ${formatError(error)}`);
  process.exit(1);
}

const report = checkCredits(publicDir, content);
if (!creditReportOk(report)) {
  if (report.uncredited.length > 0) {
    console.error(`✖ ${report.uncredited.length} file(s) have no entry in credits.json:`);
    for (const file of report.uncredited) console.error(`  public/${file}`);
  }
  for (const { creature, field, credit } of report.unresolved) {
    console.error(`✖ Creature "${creature}" ${field} refers to unknown Credit "${credit}"`);
  }
  for (const { credit, file } of report.missingFiles) {
    console.error(`✖ Credit "${credit}" lists public/${file}, which does not exist`);
  }
  for (const { creature, file, credit, problem } of report.unprintable) {
    console.error(
      `✖ Creature "${creature}" offers public/${file} to 3D print, but ${problem} ("${credit}")`,
    );
  }
  process.exit(1);
}

console.log(`✔ Every asset has a Credit (${content.credits.length} Credit(s) checked).`);
