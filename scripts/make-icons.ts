/**
 * Makes every icon, iOS splash screen and the social preview image from the Dinoverse mark
 * (src/brand.ts, ADR 0006), so they always match. Renders with Playwright's Chromium.
 *
 * Usage: npm run icons
 *
 * Writes, under public/ (the full list is scripts/icon-set.ts):
 *   favicon.svg, favicon.ico (16, 32, 48), apple-touch-icon.png (180),
 *   icons/favicon-{16,32,48,96}, icons/apple-touch-icon-{120,152,167},
 *   icons/android-chrome-{36…512}, icons/maskable-{192,512}, icons/monochrome-512,
 *   icons/mstile-{70x70,150x150,310x150,310x310}, icons/safari-pinned-tab.svg,
 *   icons/splash/apple-splash-*.png (iOS launch screens), og-image.jpg (1200 × 630)
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, type Page } from '@playwright/test';
import { scenePath } from '../src/components/scene.ts';
import { SITE } from '../src/site.ts';
import { BRAND, markSvg, maskIconSvg } from '../src/brand.ts';
import {
  ICO_SIZES,
  PNG_ICONS,
  SAFARI_PINNED_TAB,
  SPLASH_SCREENS,
  splashFile,
  type IconStyle,
  type PngIcon,
} from './icon-set.ts';

const publicDir = resolve('public');
mkdirSync(join(publicDir, 'icons'), { recursive: true });
rmSync(join(publicDir, 'icons/splash'), { recursive: true, force: true });
mkdirSync(join(publicDir, 'icons/splash'), { recursive: true });

const workDir = resolve('node_modules/.tmp/icons');
mkdirSync(workDir, { recursive: true });
let renders = 0;

const font = (pkg: string, file: string) =>
  pathToFileURL(resolve('node_modules/@fontsource', pkg, 'files', file)).href;

async function render(
  page: Page,
  html: string,
  width: number,
  height: number,
  type: 'png' | 'jpeg' = 'png',
): Promise<Buffer> {
  // A real file, so file:// fonts load.
  const file = join(workDir, `icon-${width}x${height}-${(renders += 1)}.html`);
  writeFileSync(file, html);
  await page.setViewportSize({ width, height });
  await page.goto(pathToFileURL(file).href);
  await page.evaluate(() => document.fonts.ready);
  return type === 'png'
    ? page.screenshot({ type, omitBackground: true })
    : page.screenshot({ type, quality: 90 });
}

/** An SVG centred on a page of the given size and background. */
function svgPage(svg: string, width: number, height: number, size: number, background: string) {
  return `<!doctype html><html><body style="margin:0;background:${background};width:${width}px;height:${height}px;display:grid;place-items:center">
  ${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}
  </body></html>`;
}

/** A white sauropod on transparent, inside Android's 66% safe zone for themed icons. */
function monochromeSvg(scale = 0.62) {
  const inset = (64 - 64 * scale) / 2;
  return maskIconSvg().replace(
    /(<svg[^>]*>)([\s\S]*)(<\/svg>)/,
    `$1<g fill="#ffffff" transform="translate(${inset} ${inset}) scale(${scale})">$2</g>$3`,
  );
}

const ICON_ART: Record<IconStyle, (icon: PngIcon) => string> = {
  tile: ({ width, height }) => svgPage(markSvg(), width, height, width, 'transparent'),
  apple: ({ width, height }) =>
    svgPage(markSvg({ bleed: true, scale: 0.86 }), width, height, width, 'transparent'),
  // Android crops maskable icons to a circle: the sauropod stays inside the central 80%.
  maskable: ({ width, height }) =>
    svgPage(markSvg({ bleed: true, scale: 0.72 }), width, height, width, 'transparent'),
  monochrome: ({ width, height }) => svgPage(monochromeSvg(), width, height, width, 'transparent'),
  // Tiles of any shape: the full-bleed mark, as tall as the tile, on the tile colour.
  windows: ({ width, height }) =>
    svgPage(markSvg({ bleed: true, scale: 0.8 }), width, height, height, BRAND.green),
};

async function renderIcons(page: Page) {
  writeFileSync(join(publicDir, 'favicon.svg'), markSvg());
  writeFileSync(join(publicDir, SAFARI_PINNED_TAB), maskIconSvg());
  for (const icon of PNG_ICONS) {
    const png = await render(page, ICON_ART[icon.style](icon), icon.width, icon.height);
    writeFileSync(join(publicDir, icon.file), png);
    console.log(`  ${icon.file}`);
  }
}

/** favicon.ico: PNG images in an ICO container (supported by every browser since IE Vista era). */
async function renderFaviconIco(page: Page) {
  const pngs: Buffer[] = [];
  for (const size of ICO_SIZES) {
    pngs.push(await render(page, svgPage(markSvg(), size, size, size, 'transparent'), size, size));
  }
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach((png, i) => {
    const size = ICO_SIZES[i]!;
    const entry = 6 + 16 * i;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt8(0, entry + 2); // no palette
    header.writeUInt8(0, entry + 3);
    header.writeUInt16LE(1, entry + 4); // colour planes
    header.writeUInt16LE(32, entry + 6); // bits per pixel
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  writeFileSync(join(publicDir, 'favicon.ico'), Buffer.concat([header, ...pngs]));
  console.log('  favicon.ico');
}

/** iOS launch screens: the mark and the name, centred on the cream background. */
async function renderSplashScreens(page: Page) {
  for (const screen of SPLASH_SCREENS) {
    const width = screen.width * screen.ratio;
    const height = screen.height * screen.ratio;
    const mark = Math.round(Math.min(width, height) * 0.28);
    const html = `<!doctype html><html><head><style>
  @font-face { font-family: 'Baloo 2'; font-weight: 800; src: url('${font('baloo-2', 'baloo-2-latin-800-normal.woff2')}'); }
  body { margin: 0; width: ${width}px; height: ${height}px; background: ${SITE.backgroundColor};
    display: flex; flex-direction: column; align-items: center; justify-content: center; gap: ${Math.round(mark * 0.18)}px; }
  p { margin: 0; font-family: 'Baloo 2', sans-serif; font-weight: 800; font-size: ${Math.round(mark * 0.36)}px; line-height: 1; color: ${BRAND.green}; }
</style></head><body>${markSvg().replace('<svg ', `<svg width="${mark}" height="${mark}" `)}<p>${SITE.name}</p></body></html>`;
    const png = await render(page, html, width, height);
    writeFileSync(join(publicDir, splashFile(screen)), png);
    console.log(`  ${splashFile(screen)}`);
  }
}

/**
 * The 1200 × 630 card shown when a link is shared on social networks and messaging apps: the
 * Dinoverse valley (npm run scene) with the site's frosted welcome card over its calm sky, so a
 * shared link looks like the site itself. Its design lives here on its own, so it can be
 * restyled without touching the icons.
 */
function ogCardHtml(): string {
  const mark = markSvg();
  const scene = pathToFileURL(resolve(publicDir, scenePath('wide', 1920))).href;
  return `<!doctype html><html><head><style>
  @font-face { font-family: 'Baloo 2'; font-weight: 800; src: url('${font('baloo-2', 'baloo-2-latin-800-normal.woff2')}'); }
  @font-face { font-family: 'Nunito'; font-weight: 700; src: url('${font('nunito', 'nunito-latin-700-normal.woff2')}'); }
  @font-face { font-family: 'Nunito'; font-weight: 800; src: url('${font('nunito', 'nunito-latin-800-normal.woff2')}'); }
  * { box-sizing: border-box; }
  body { margin: 0; width: 1200px; height: 630px; overflow: hidden; font-family: Nunito, sans-serif;
    color: ${BRAND.ink}; position: relative; background: #cfe2ee url('${scene}') 70% 62% / cover no-repeat; }
  .card { position: absolute; left: 56px; top: 64px; width: 640px; padding: 40px 48px 40px;
    border-radius: 36px; background: rgb(255 255 255 / 86%); border: 3px solid rgb(255 255 255 / 70%);
    box-shadow: 0 6px 0 rgb(22 79 53 / 22%), 0 30px 60px -20px rgb(20 40 30 / 45%); }
  .brand { display: flex; align-items: center; gap: 22px; }
  .brand svg { width: 88px; height: 88px; flex: none; }
  h1 { margin: 0; font-family: 'Baloo 2', sans-serif; font-weight: 800; font-size: 84px; line-height: 1; color: ${BRAND.greenDark}; letter-spacing: -1px; }
  p { margin: 24px 0 0; font-size: 36px; font-weight: 800; line-height: 1.15; white-space: nowrap; }
  ul { display: flex; flex-wrap: nowrap; gap: 10px; margin: 26px 0 0; padding: 0; list-style: none; }
  li { padding: 8px 18px; border-radius: 999px; background: #e2f1e8; color: ${BRAND.greenDark}; font-size: 24px; font-weight: 800; white-space: nowrap; }
  li:nth-child(2) { background: #dcecf8; color: #145c8a; }
  li:nth-child(3) { background: #fde2b8; color: #8f3f0a; }
  li:nth-child(4) { background: #f6e1ea; color: #8a2a5b; }
  .free { margin: 26px 0 0; font-size: 21px; font-weight: 700; color: #5c4d3c; white-space: nowrap; }
</style></head><body>
  <div class="card">
    <div class="brand">${mark.replace('<svg ', '<svg role="img" ')}<h1>${SITE.name}</h1></div>
    <p>Explore dinosaurs in 3D and AR</p>
    <ul><li>Facts</li><li>Read-aloud</li><li>Quizzes</li><li>Games</li></ul>
    <div class="free">Free for kids · No ads · No accounts · No tracking</div>
  </div>
</body></html>`;
}

/** Writes og-image.jpg from ogCardHtml(). */
async function renderOgImage(page: Page) {
  // JPEG keeps it well under WhatsApp's ~300 KB preview limit.
  const jpeg = await render(page, ogCardHtml(), SITE.ogImage.width, SITE.ogImage.height, 'jpeg');
  writeFileSync(join(publicDir, SITE.ogImage.path), jpeg);
  console.log(`  ${SITE.ogImage.path}`);
}

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
await renderIcons(page);
await renderFaviconIco(page);
await renderSplashScreens(page);
await renderOgImage(page);
await browser.close();
