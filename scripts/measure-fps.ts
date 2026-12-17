/**
 * Measures the 3D viewer's frame rate while it orbits (PRD §12.4, issue #43), and My Dino Park's
 * while a Creature is dragged around a park of 8 (#79), and prints Markdown table rows for
 * docs/performance.md.
 *
 * Usage: npm run build && npm run measure:fps [-- --url http://localhost:3225/ --headed]
 * Starts `vite preview` on port 3225 unless --url is given. Use --headed with the real GPU for a
 * laptop measurement; headless runs use software WebGL (SwiftShader) and read far lower.
 * Add --cpu-throttle 4 to slow the CPU fourfold (Chrome DevTools throttling) as a rough stand-in
 * for a mid-range laptop. It does not slow the GPU, so it is no substitute for a real device.
 */
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { cpus, platform, release } from 'node:os';
import { chromium } from '@playwright/test';
import { argValue } from './lib/args.ts';
import { SAVED_STATE_VERSION } from '../src/lib/storage/state.ts';

const headed = process.argv.includes('--headed');
const given = argValue('url', '');
const base = given || 'http://localhost:3225/';
const seconds = Number(argValue('seconds', '10'));
const throttle = Number(argValue('cpu-throttle', '1'));

const preview = given
  ? undefined
  : spawn('npx', ['vite', 'preview'], { stdio: 'ignore', detached: false });
for (let i = 0; i < 60; i++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch {
    // Not up yet.
  }
  await new Promise((resolve) => setTimeout(resolve, 500));
}

const browser = await chromium.launch({
  headless: !headed,
  args: headed ? [] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
/**
 * A saved state with every Creature's Sticker and 8 Creatures in My Dino Park, written before
 * the page loads. A plain string, like the frame counter below.
 */
const PARK_SEED = `(() => {
  const ids = ${JSON.stringify(roster().map((c) => c.id))};
  const park = ${JSON.stringify(parkOfEight())};
  const today = new Date().toISOString().slice(0, 10);
  const saved = JSON.parse(localStorage.getItem('dinoverse') || 'null');
  if (saved && saved.state && saved.state.progress && saved.state.progress.park.length) return;
  localStorage.setItem('dinoverse', JSON.stringify({ version: ${SAVED_STATE_VERSION}, state: {
    progress: { stickers: ids.map((id) => ({ id, earned: today })), park },
  } }));
})()`;

function roster(): { id: string; diet: string }[] {
  return readdirSync('src/data/creatures')
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(`src/data/creatures/${file}`, 'utf8')));
}

/** 8 Creatures, plant-eaters in the meadow and the rest in the enclosure, as the park would. */
function parkOfEight() {
  let meadow = 0;
  let enclosure = 0;
  return roster()
    .slice(0, 8)
    .map(({ id, diet }, i) => {
      const inMeadow = diet === 'herbivore';
      const n = inMeadow ? meadow++ : enclosure++;
      return {
        key: `m${i}`,
        creatureId: id,
        x: inMeadow ? 0.12 + (n % 4) * 0.1 : 0.72 + (n % 3) * 0.1,
        y: 0.45 + (n % 3) * 0.2,
      };
    });
}

const results: string[] = [];
try {
  for (const { label, path, ready, drag } of [
    {
      label: 'Viewer, T. rex Life',
      path: '/creatures/tyrannosaurus-rex',
      ready: 'canvas',
      drag: 'canvas',
    },
    { label: 'Size lineup', path: '/lineup', ready: 'canvas', drag: 'canvas' },
    {
      label: 'My Dino Park, 8 Creatures',
      path: '/park?fps',
      ready: '[data-testid="park-scene"]',
      drag: '[data-testid="park-scene"] [aria-pressed]',
    },
    {
      // The heaviest Volcano (ADR 0008): explosive bursts and ash at night, with the sea.
      label: 'Volcano Maker, explosive stratovolcano at night',
      path: '/volcano?fps&type=stratovolcano&eruption=explosive&setting=island&time=night&erupt=1',
      ready: 'canvas[data-framed="true"]',
      drag: 'canvas',
    },
  ]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    if (throttle > 1) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle });
    }
    if (path.startsWith('/park')) await page.addInitScript(PARK_SEED);
    await page.goto(`${base}${path}`);
    await page.waitForSelector(ready, { timeout: 60_000 });
    await page.waitForTimeout(3000);
    const canvas = page.locator(ready).first();
    const area = (await canvas.boundingBox())!;
    const box = (await page.locator(drag).first().boundingBox())!;
    // Count frames with requestAnimationFrame while dragging to orbit the camera.
    // A plain string, so the bundler's helper functions never leak into the page.
    await page.evaluate(`(() => {
      window.frames_ = 0;
      window.counting_ = true;
      const tick = () => {
        if (!window.counting_) return;
        window.frames_ += 1;
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    })()`);
    const start = Date.now();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    let step = 0;
    while (Date.now() - start < seconds * 1000) {
      step += 1;
      const x =
        box.x + box.width / 2 + Math.sin(step / 20) * area.width * (drag === ready ? 0.3 : 0.12);
      await page.mouse.move(x, box.y + box.height / 2, { steps: 2 });
    }
    await page.mouse.up();
    const elapsed = (Date.now() - start) / 1000;
    const frames = Number(
      await page.evaluate('(() => { window.counting_ = false; return window.frames_; })()'),
    );
    const quality = await canvas.getAttribute('data-quality');
    results.push(
      `| ${new Date().toISOString().slice(0, 10)} | ${label} | ${platform()} ${release()}, ${cpus()[0]?.model ?? 'CPU'} | ${headed ? 'Chromium, GPU' : 'Chromium, SwiftShader'}${throttle > 1 ? `, CPU ÷${throttle}` : ''} | ${(frames / elapsed).toFixed(0)} fps | ${quality ?? '-'} |`,
    );
    await page.close();
  }
} finally {
  await browser.close();
  preview?.kill();
}
console.log('| Date | View | Device | Browser | Orbit frame rate | Quality |');
console.log('|---|---|---|---|---|---|');
for (const row of results) console.log(row);
