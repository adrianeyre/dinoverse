/**
 * Renders a card thumbnail for every Creature from its Life model (PRD §11.2) and commits it to
 * public/images/thumbnails/<id>.webp. The thumbnail is added to the Life model's Credit (it is a
 * rendering of that model) and to the Creature's `thumbnail` field.
 *
 * Usage: npm run thumbnails [-- --id tyrannosaurus-rex]
 * Needs Playwright's Chromium (npx playwright install chromium), which also encodes the WebP.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { argValue } from './lib/args.ts';

const root = process.cwd();
const dataDir = resolve('src/data');
const only = argValue('id', '');
const outDir = resolve('public/images/thumbnails');
mkdirSync(outDir, { recursive: true });

const server = await createServer({
  configFile: false,
  root: resolve('scripts/thumbnail'),
  publicDir: resolve('public'),
  logLevel: 'error',
  server: { port: 0, host: '127.0.0.1' },
});
await server.listen();
const address = server.httpServer!.address();
const port = typeof address === 'object' && address ? address.port : 0;

const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });

const creditsPath = join(dataDir, 'credits.json');
const credits = JSON.parse(readFileSync(creditsPath, 'utf8')) as {
  id: string;
  files: string[];
}[];
const files = readdirSync(join(dataDir, 'creatures')).filter((name) => name.endsWith('.json'));
let failed = false;

for (const name of files) {
  const path = join(dataDir, 'creatures', name);
  const creature = JSON.parse(readFileSync(path, 'utf8'));
  if (only && creature.id !== only) continue;
  await page.goto(
    `http://127.0.0.1:${port}/index.html?model=${encodeURIComponent(creature.models.life.file)}`,
  );
  await page.waitForFunction(() => window.thumbnailDone || window.thumbnailError, null, {
    timeout: 120_000,
  });
  const error = await page.evaluate(() => window.thumbnailError);
  if (error) {
    console.error(`✖ ${creature.id}: ${error}`);
    failed = true;
    continue;
  }
  const dataUrl = await page.evaluate(() => window.thumbnailWebp ?? '');
  if (!dataUrl.startsWith('data:image/webp;base64,')) {
    console.error(`✖ ${creature.id}: the browser could not encode WebP`);
    failed = true;
    continue;
  }
  const relative = `images/thumbnails/${creature.id}.webp`;
  writeFileSync(resolve('public', relative), Buffer.from(dataUrl.split(',')[1]!, 'base64'));

  creature.thumbnail = relative;
  writeFileSync(path, `${JSON.stringify(creature, null, 2)}\n`);
  for (const credit of credits) {
    credit.files = credit.files.filter((file) => file !== relative);
  }
  const credit = credits.find((entry) => entry.id === creature.models.life.credit);
  if (credit) credit.files.push(relative);
  else {
    console.error(`✖ ${creature.id}: Life model Credit "${creature.models.life.credit}" missing`);
    failed = true;
  }
  console.log(`✔ ${relative}`);
}

writeFileSync(creditsPath, `${JSON.stringify(credits, null, 2)}\n`);
await browser.close();
await server.close();
execFileSync('npx', ['prettier', '--write', 'src/data'], { cwd: root, stdio: 'ignore' });
process.exit(failed ? 1 : 0);
