/**
 * CI gate 5: 3D-print files are one solid, watertight, manifold shell (PRD C6, #85).
 * Usage: npm run check:print [-- --data <dir> --public <dir>]
 */
import { resolve } from 'node:path';
import { argValue } from './lib/args.ts';
import { formatError, validateContent } from './lib/content.ts';
import { checkPrintModels } from './lib/print-models.ts';

const dataDir = resolve(argValue('data', 'src/data'));
const publicDir = resolve(argValue('public', 'public'));
const { errors, content } = validateContent(dataDir);
if (errors.length > 0) {
  console.error(
    '✖ Content is invalid, so print files cannot be checked. Run npm run validate:content.',
  );
  for (const error of errors) console.error(`  ${formatError(error)}`);
  process.exit(1);
}

const results = checkPrintModels(publicDir, content);
let failed = 0;
for (const result of results) {
  if (result.problems.length > 0) {
    failed++;
    for (const problem of result.problems) {
      console.error(`✖ ${result.creature}: public/${result.file} ${problem}`);
    }
  } else {
    const [x, y, z] = result.sizeMm!.map((n) => n.toFixed(0));
    console.log(
      `✔ ${result.creature}: public/${result.file} is one solid (${result.triangles} triangles, ${x}×${y}×${z} mm, ${(result.volumeMm3! / 1000).toFixed(1)} cm³)`,
    );
  }
}
if (failed > 0) process.exit(1);
console.log(`✔ ${results.length} 3D-print file(s) are print-ready.`);
