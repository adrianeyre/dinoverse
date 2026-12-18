/**
 * CI gate 4: published size budget, plus the "no committed USDZ" rule (ADR 0002).
 * Run after `npm run build`.
 * Usage: npm run check:size [-- --dist <dir> --warn-mb 700 --fail-mb 900]
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { argValue } from './lib/args.ts';
import { listFiles } from './lib/files.ts';
import {
  FAIL_MB,
  VOLCANO_BUDGET_MB,
  WARN_MB,
  checkLazyVolcanoCode,
  findUndocumentedUsdz,
  MB,
  formatMb,
  measureDist,
  measureVolcanoAssets,
  summaryMarkdown,
  type UsdzException,
} from './lib/size-budget.ts';

const distDir = resolve(argValue('dist', 'dist'));
const warnMb = Number(argValue('warn-mb', String(WARN_MB)));
const failMb = Number(argValue('fail-mb', String(FAIL_MB)));
let failed = false;

// 1. No USDZ files without a documented exception.
const exceptionsPath = resolve('docs/usdz-exceptions.json');
const exceptions: UsdzException[] = existsSync(exceptionsPath)
  ? JSON.parse(readFileSync(exceptionsPath, 'utf8'))
  : [];
let tracked: string[];
try {
  tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
} catch {
  tracked = listFiles(resolve('.')).filter((file) => !file.startsWith('node_modules/'));
}
const usdz = [
  ...findUndocumentedUsdz(tracked, exceptions),
  ...findUndocumentedUsdz(
    listFiles(distDir).map((file) => `dist/${file}`),
    exceptions.map((e) => ({ ...e, file: e.file.replace(/^public\//, 'dist/') })),
  ),
];
if (usdz.length > 0) {
  failed = true;
  for (const file of usdz) {
    console.log(
      `::error file=${file},title=USDZ committed::${file} is a USDZ file. USDZ is generated on device (ADR 0002); add a documented exception to docs/usdz-exceptions.json if it is really needed.`,
    );
  }
}

// 2. Published size.
if (!existsSync(distDir)) {
  console.log(`::error title=Size budget::${distDir} does not exist. Run npm run build first.`);
  process.exit(1);
}
const report = measureDist(distDir, { warnMb, failMb });
const summary = summaryMarkdown(report, warnMb, failMb);
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);

if (report.status === 'warn') {
  console.log(
    `::warning title=Size budget warning::The published site is ${formatMb(report.totalBytes)}, over the ${warnMb} MB warning line. Plan to move heavy models to separate free hosting (ADR 0002).`,
  );
}
if (report.status === 'fail') {
  failed = true;
  console.log(
    `::error title=Size budget exceeded::The published site is ${formatMb(report.totalBytes)}, over the ${failMb} MB limit. The deploy is blocked (ADR 0002).`,
  );
}

// 3. Volcano Maker (ADR 0008): its own assets within budget, and its code loaded only when opened.
const volcanoBytes = measureVolcanoAssets(distDir);
console.log(`Volcano Maker assets: ${formatMb(volcanoBytes)} (budget ${VOLCANO_BUDGET_MB} MB)`);
if (volcanoBytes > VOLCANO_BUDGET_MB * MB) {
  failed = true;
  console.log(
    `::error title=Volcano Maker budget::Volcano Maker's own assets are ${formatMb(volcanoBytes)}, over its ${VOLCANO_BUDGET_MB} MB budget (ADR 0008).`,
  );
}
if (existsSync(resolve(distDir, 'index.html'))) {
  const lazy = checkLazyVolcanoCode(distDir);
  if (lazy.eager.length > 0 || !lazy.found) {
    failed = true;
    console.log(
      lazy.found
        ? `::error title=Volcano Maker not lazy::Volcano Maker's code is in what the home page loads (${lazy.eager.join(', ')}). It must be lazy-loaded (ADR 0008).`
        : "::error title=Volcano Maker not found::No built chunk holds Volcano Maker's page code, so the lazy-loading check cannot run.",
    );
  }
}

process.exit(failed ? 1 : 0);
