/**
 * Search, social and install metadata, written into the built site (ADR 0006, ADR 0009).
 *
 * index.html holds a `<!-- seo -->` marker in its head and a `<!-- seo-content -->` marker in its
 * root. The build writes one HTML file per page in src/app/seo-pages.ts (`/creatures/triceratops`
 * becomes `creatures/triceratops.html`, which GitHub Pages serves at that address), each with its own title, description, canonical
 * address, robots rules, Open Graph and X/Twitter card tags, structured data (JSON-LD), every icon
 * link and some crawlable text that React replaces. It also writes 404.html (which boots the app,
 * so unknown addresses still show its Page not found), site.webmanifest, browserconfig.xml,
 * robots.txt and sitemap.xml. `npm run dev` gets the home page's tags; `npm run preview` serves
 * the page files as GitHub Pages does.
 */
import { SCENE_TALL, SCENE_WIDE, scenePath, type SceneShot } from '../src/components/scene.ts';
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { absoluteUrl, SITE } from '../src/site.ts';
import {
  findSeoPage,
  notFoundPage,
  seoPages,
  type SeoCreature,
  type SeoPage,
} from '../src/app/seo-pages.ts';
import {
  ANDROID_ICONS,
  APPLE_TOUCH_ICONS,
  FAVICONS,
  MASKABLE_ICONS,
  MONOCHROME_ICONS,
  SAFARI_PINNED_TAB,
  SPLASH_SCREENS,
  splashFile,
  splashMedia,
  WINDOWS_TILES,
} from './icon-set.ts';

export const SEO_MARKER = '<!-- seo -->';
export const CONTENT_MARKER = '<!-- seo-content -->';

function attr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

const text = (value: string) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** The Creatures, read straight from the content files (the app reads them through Vite). */
export function loadCreatures(root = process.cwd()): SeoCreature[] {
  const dir = resolve(root, 'src/data/creatures');
  return readdirSync(dir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => JSON.parse(readFileSync(join(dir, file), 'utf8')) as SeoCreature);
}

export interface ImageInfo {
  width: number;
  height: number;
  type: string;
}

/** Reads a PNG, JPEG or WebP's size from its header, so link previews can lay out early. */
export function imageInfo(bytes: Buffer): ImageInfo | undefined {
  if (bytes.subarray(1, 4).toString('ascii') === 'PNG') {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), type: 'image/png' };
  }
  if (bytes.subarray(0, 4).toString('ascii') === 'RIFF') {
    const chunk = bytes.subarray(12, 16).toString('ascii');
    const type = 'image/webp';
    if (chunk === 'VP8X') {
      return { width: bytes.readUIntLE(24, 3) + 1, height: bytes.readUIntLE(27, 3) + 1, type };
    }
    if (chunk === 'VP8 ') {
      return {
        width: bytes.readUInt16LE(26) & 0x3fff,
        height: bytes.readUInt16LE(28) & 0x3fff,
        type,
      };
    }
    if (chunk === 'VP8L') {
      const bits = bytes.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1, type };
    }
    return undefined;
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset < bytes.length) {
      const marker = bytes[offset + 1]!;
      const length = bytes.readUInt16BE(offset + 2);
      // Start-of-frame markers, except DHT (C4), JPG (C8) and DAC (CC).
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
        return {
          height: bytes.readUInt16BE(offset + 5),
          width: bytes.readUInt16BE(offset + 7),
          type: 'image/jpeg',
        };
      }
      offset += 2 + length;
    }
  }
  return undefined;
}

/** A link preview picture: the page's own, or the site's social card. */
export interface PreviewImage {
  url: string;
  alt: string;
  width?: number;
  height?: number;
  type?: string;
}

function previewImage(page: SeoPage, images: (path: string) => ImageInfo | undefined) {
  if (page.image) {
    return { url: absoluteUrl(page.image.path), alt: page.image.alt, ...images(page.image.path) };
  }
  const { path, width, height, alt } = SITE.ogImage;
  return { url: absoluteUrl(path), alt, width, height, type: 'image/jpeg' };
}

const noImages = () => undefined;

/** Structured data (schema.org) for search engines' rich results. */
export function structuredData(page: SeoPage, image = previewImage(page, noImages)): object {
  const site = absoluteUrl();
  const url = absoluteUrl(page.path);
  const creature = page.creature;
  const creatureId = creature ? `${absoluteUrl(`creatures/${creature.id}`)}#creature` : '';
  const graph: object[] = [
    {
      '@type': 'WebSite',
      '@id': `${site}#website`,
      url: site,
      name: SITE.name,
      description: SITE.description,
      inLanguage: SITE.language,
      publisher: { '@id': `${site}#author` },
    },
    { '@type': 'Person', '@id': `${site}#author`, name: SITE.author, url: SITE.authorUrl },
  ];
  if (page.path === '/') {
    graph.push({
      '@type': 'WebApplication',
      '@id': `${site}#app`,
      name: SITE.name,
      url: site,
      description: SITE.description,
      image: image.url,
      applicationCategory: 'EducationalApplication',
      applicationSubCategory: 'Dinosaur explorer',
      operatingSystem: 'Any',
      browserRequirements: 'Requires JavaScript. The 3D viewer needs WebGL.',
      isAccessibleForFree: true,
      inLanguage: SITE.language,
      audience: { '@type': 'EducationalAudience', educationalRole: 'student' },
      typicalAgeRange: '4-12',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'GBP' },
      author: { '@id': `${site}#author` },
      accessibilitySummary:
        'Built to meet WCAG 2.2 Level AA: every feature works from the keyboard, with screen reader support, read-aloud, sufficient contrast, a high-contrast theme, reduced motion and a dyslexia-friendly font.',
      accessibilityFeature: [
        'alternativeText',
        'highContrastDisplay',
        'readingOrder',
        'structuralNavigation',
        'reducedMotion',
        'ttsMarkup',
      ],
      accessMode: ['textual', 'visual', 'auditory'],
    });
  }
  if (creature) {
    graph.push({
      '@type': 'Thing',
      '@id': creatureId,
      name: creature.name,
      ...(creature.nickname ? { alternateName: creature.nickname } : {}),
      description: `${creature.name} (‘${creature.meaning}’) was a prehistoric ${creature.group} from the ${creature.period}.`,
      ...(creature.thumbnail ? { image: absoluteUrl(creature.thumbnail) } : {}),
      url: absoluteUrl(`creatures/${creature.id}`),
    });
  }
  graph.push({
    '@type': 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: page.title,
    description: page.description,
    isPartOf: { '@id': `${site}#website` },
    inLanguage: SITE.language,
    primaryImageOfPage: { '@type': 'ImageObject', url: image.url },
    ...(page.path === '/' ? { about: { '@id': `${site}#app` } } : {}),
    ...(creature ? { about: { '@id': creatureId } } : {}),
    ...(page.creatureHome ? { mainEntity: { '@id': creatureId } } : {}),
    ...(page.breadcrumbs.length > 1 ? { breadcrumb: { '@id': `${url}#breadcrumb` } } : {}),
  });
  if (page.breadcrumbs.length > 1) {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: page.breadcrumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.label,
        item: absoluteUrl(crumb.path),
      })),
    });
  }
  return { '@context': 'https://schema.org', '@graph': graph };
}

const INDEX_ROBOTS = 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';

/**
 * Preloads for the valley hero, one per crop, matching SceneBackdrop's `<picture>` (portrait on
 * screens taller than 4:5, landscape otherwise), so the browser fetches only the one it shows.
 */
export function scenePreloadTags(base: string): string[] {
  const set = (shot: SceneShot, widths: readonly number[]) =>
    widths.map((w) => `${base}${scenePath(shot, w)} ${w}w`).join(', ');
  return [
    `<link rel="preload" as="image" type="image/webp" fetchpriority="high" media="(max-aspect-ratio: 4/5)" imagesrcset="${set('tall', SCENE_TALL)}" imagesizes="100vw" />`,
    `<link rel="preload" as="image" type="image/webp" fetchpriority="high" media="(min-aspect-ratio: 4.001/5)" imagesrcset="${set('wide', SCENE_WIDE)}" imagesizes="100vw" />`,
  ];
}

/** Every tag a page's head gets. `base` is Vite's base path, such as `/`. */
export function headTags(
  base: string,
  page: SeoPage,
  image = previewImage(page, noImages),
): string {
  const url = absoluteUrl(page.path);
  const at = (file: string) => `${base}${file}`;
  const meta = (key: 'name' | 'property', name: string, content: string) =>
    `<meta ${key}="${name}" content="${attr(content)}" />`;
  const icon = (rel: string, file: string, size: number, type = 'image/png') =>
    `<link rel="${rel}" href="${at(file)}" type="${type}" sizes="${size}x${size}" />`;
  const json = JSON.stringify(structuredData(page, image)).replace(/</g, '\\u003c');
  const shared = page.path !== '/404.html';
  return [
    `<title>${text(page.title)}</title>`,
    meta('name', 'description', page.description),
    ...(page.path === '/' ? [meta('name', 'keywords', SITE.keywords.join(', '))] : []),
    meta('name', 'author', SITE.author),
    // Home's largest picture is the valley hero (SceneBackdrop): start fetching it straight away.
    ...(page.path === '/' ? scenePreloadTags(base) : []),
    ...(page.index ? [`<link rel="canonical" href="${url}" />`] : []),
    meta('name', 'robots', page.index ? INDEX_ROBOTS : 'noindex, follow'),
    // Browser chrome and installing to a home screen.
    meta('name', 'application-name', SITE.name),
    meta('name', 'apple-mobile-web-app-title', SITE.name),
    meta('name', 'mobile-web-app-capable', 'yes'),
    meta('name', 'apple-mobile-web-app-capable', 'yes'),
    meta('name', 'apple-mobile-web-app-status-bar-style', 'default'),
    meta('name', 'format-detection', 'telephone=no'),
    `<meta name="theme-color" content="${SITE.themeColor}" />`,
    meta('name', 'msapplication-TileColor', SITE.themeColor),
    meta('name', 'msapplication-config', at('browserconfig.xml')),
    `<link rel="icon" href="${at('favicon.ico')}" sizes="16x16 32x32 48x48" />`,
    `<link rel="icon" href="${at('favicon.svg')}" type="image/svg+xml" />`,
    ...[...FAVICONS].reverse().map(({ file, width }) => icon('icon', file, width)),
    ...APPLE_TOUCH_ICONS.map(({ file, width }) => icon('apple-touch-icon', file, width)),
    ...SPLASH_SCREENS.map(
      (screen) =>
        `<link rel="apple-touch-startup-image" media="${splashMedia(screen)}" href="${at(splashFile(screen))}" />`,
    ),
    `<link rel="mask-icon" href="${at(SAFARI_PINNED_TAB)}" color="${SITE.themeColor}" />`,
    `<link rel="manifest" href="${at('site.webmanifest')}" />`,
    `<link rel="sitemap" type="application/xml" href="${at('sitemap.xml')}" />`,
    `<link rel="author" href="${SITE.authorUrl}" />`,
    // Link previews: Open Graph (Facebook, LinkedIn, WhatsApp, Slack, Discord, iMessage…).
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', SITE.name),
    meta('property', 'og:title', page.title),
    meta('property', 'og:description', page.description),
    ...(shared ? [meta('property', 'og:url', url)] : []),
    meta('property', 'og:locale', SITE.locale),
    meta('property', 'og:image', image.url),
    meta('property', 'og:image:secure_url', image.url),
    ...(image.type ? [meta('property', 'og:image:type', image.type)] : []),
    ...(image.width ? [meta('property', 'og:image:width', String(image.width))] : []),
    ...(image.height ? [meta('property', 'og:image:height', String(image.height))] : []),
    meta('property', 'og:image:alt', image.alt),
    // X (Twitter) and the networks that read its tags (Bluesky, Mastodon, Telegram).
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', page.title),
    meta('name', 'twitter:description', page.description),
    meta('name', 'twitter:image', image.url),
    meta('name', 'twitter:image:alt', image.alt),
    `<script type="application/ld+json">${json}</script>`,
  ].join('\n    ');
}

/**
 * The crawlable text in the page's root: a breadcrumb, heading, paragraphs and links. It sits in
 * `<noscript>`, so nobody sees it flash before the app starts; React replaces it.
 */
export function pageContent(base: string, page: SeoPage): string {
  const href = (path: string) => `${base}${path.replace(/^\//, '')}`;
  const link = ({ label, path }: { label: string; path: string }) =>
    `<a href="${attr(href(path))}">${text(label)}</a>`;
  const crumbs =
    page.breadcrumbs.length > 1
      ? `<nav aria-label="Breadcrumb"><p>${page.breadcrumbs
          .map((crumb, i) => (i === page.breadcrumbs.length - 1 ? text(crumb.label) : link(crumb)))
          .join(' › ')}</p></nav>`
      : '';
  return `<noscript>
        <main style="max-width: 40rem; margin: 2rem auto; padding: 0 1rem; font-family: system-ui, sans-serif; line-height: 1.6">
          ${crumbs}${crumbs ? '\n          ' : ''}<h1>${text(page.heading)}</h1>
          ${page.text.map((paragraph) => `<p>${text(paragraph)}</p>`).join('\n          ')}
          <ul>${page.links.map((item) => `<li>${link(item)}</li>`).join('')}</ul>
          <p>Free for kids, with no ads, no accounts and no tracking. Dinoverse needs JavaScript: please turn it on to explore.</p>
        </main>
      </noscript>`;
}

/** Fills index.html's markers for one page. */
export function renderPage(
  template: string,
  base: string,
  page: SeoPage,
  images: (path: string) => ImageInfo | undefined = noImages,
): string {
  for (const marker of [SEO_MARKER, CONTENT_MARKER]) {
    if (!template.includes(marker)) throw new Error(`index.html has no ${marker} marker`);
  }
  return template
    .replace(SEO_MARKER, () => headTags(base, page, previewImage(page, images)))
    .replace(CONTENT_MARKER, () => pageContent(base, page));
}

/**
 * Where a page's HTML file goes in the build: `creatures/triceratops.html`. GitHub Pages serves it
 * at `/creatures/triceratops` with no redirect, beside a `creatures/triceratops/` folder if any.
 */
export function pageFile(page: SeoPage): string {
  if (page.path === '/') return 'index.html';
  if (page.path.endsWith('.html')) return page.path.slice(1);
  return `${page.path.slice(1)}.html`;
}

/** The web app manifest: name, colours, icons and shortcuts for installing the site. */
export function webManifest(base: string): string {
  const png = ({ file, width }: { file: string; width: number }, purpose?: string) => ({
    src: `${base}${file}`,
    sizes: `${width}x${width}`,
    type: 'image/png',
    ...(purpose ? { purpose } : {}),
  });
  const shortcutIcon = [png(ANDROID_ICONS.find((icon) => icon.width === 96)!)];
  const shortcut = (name: string, path: string, description: string) => ({
    name,
    short_name: name,
    description,
    url: `${base}${path}`,
    icons: shortcutIcon,
  });
  return `${JSON.stringify(
    {
      id: base,
      name: `${SITE.name}: ${SITE.tagline}`,
      short_name: SITE.name,
      description: SITE.description,
      lang: SITE.language,
      dir: 'ltr',
      start_url: base,
      scope: base,
      display: 'standalone',
      display_override: ['standalone', 'minimal-ui'],
      orientation: 'any',
      theme_color: SITE.themeColor,
      background_color: SITE.backgroundColor,
      categories: ['education', 'kids', 'entertainment'],
      prefer_related_applications: false,
      launch_handler: { client_mode: ['navigate-existing', 'auto'] },
      icons: [
        ...ANDROID_ICONS.map((icon) => png(icon)),
        ...MASKABLE_ICONS.map((icon) => png(icon, 'maskable')),
        ...MONOCHROME_ICONS.map((icon) => png(icon, 'monochrome')),
        { src: `${base}favicon.svg`, sizes: 'any', type: 'image/svg+xml' },
      ],
      shortcuts: [
        shortcut('Browse', 'browse', 'Find a Creature to explore in 3D'),
        shortcut('Games', 'games', 'Play dinosaur games'),
        shortcut('Quizzes', 'quiz', 'Take the Big quiz'),
        shortcut('Size lineup', 'lineup', 'Compare how big Creatures were'),
      ],
    },
    null,
    2,
  )}\n`;
}

/** Windows' pinned-site tiles. */
export function browserConfig(base: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<browserconfig>
  <msapplication>
    <tile>
${WINDOWS_TILES.map(({ element, file }) => `      <${element} src="${base}${file}"/>`).join('\n')}
      <TileColor>${SITE.themeColor}</TileColor>
    </tile>
  </msapplication>
</browserconfig>
`;
}

/** robots.txt, at the root of the site's own domain, pointing crawlers at the sitemap. */
export function robotsTxt(): string {
  return `# ${SITE.name}\nUser-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl('sitemap.xml')}\n`;
}

/** The sitemap: every indexable page, with its picture. `lastmod(page)` is a YYYY-MM-DD date. */
export function sitemapXml(pages: readonly SeoPage[], lastmod: (page: SeoPage) => string): string {
  const entries = pages
    .filter((page) => page.index)
    .map((page) => {
      const image = page.image ? absoluteUrl(page.image.path) : null;
      return [
        '  <url>',
        `    <loc>${absoluteUrl(page.path)}</loc>`,
        `    <lastmod>${lastmod(page)}</lastmod>`,
        ...(image
          ? ['    <image:image>', `      <image:loc>${image}</image:loc>`, '    </image:image>']
          : page.path === '/'
            ? [
                '    <image:image>',
                `      <image:loc>${absoluteUrl(SITE.ogImage.path)}</image:loc>`,
                '    </image:image>',
              ]
            : []),
        '  </url>',
      ].join('\n');
    });
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join('\n')}
</urlset>
`;
}

/**
 * When each page last changed, from git: a Creature's pages from its content file, every other
 * page from the latest commit. Falls back to today outside a git checkout.
 */
export function lastModified(root: string): (page: SeoPage) => string {
  const today = new Date().toISOString().slice(0, 10);
  const git = (args: string[]) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  let latest = today;
  const files = new Map<string, string>();
  try {
    latest = git(['log', '-1', '--format=%cs']).trim() || today;
    let date = latest;
    for (const line of git(['log', '--format=@%cs', '--name-only', '--', 'src/data/creatures'])
      .split('\n')
      .filter(Boolean)) {
      if (line.startsWith('@')) date = line.slice(1);
      else if (!files.has(line)) files.set(line, date);
    }
  } catch {
    // Not a git checkout (or no git): every page gets today's date.
  }
  return (page) =>
    (page.creature && files.get(`src/data/creatures/${page.creature.id}.json`)) || latest;
}

/** The files the build writes beside index.html: name, contents and media type. */
export function generatedFiles(
  base: string,
  pages: readonly SeoPage[],
  lastmod: (page: SeoPage) => string,
): [string, string, string][] {
  return [
    ['site.webmanifest', webManifest(base), 'application/manifest+json'],
    ['browserconfig.xml', browserConfig(base), 'application/xml'],
    ['robots.txt', robotsTxt(), 'text/plain'],
    ['sitemap.xml', sitemapXml(pages, lastmod), 'application/xml'],
  ];
}

/** The Vite plugin: tags into index.html, a page per route and the generated files. */
export function seo(): Plugin {
  let base = '/';
  let root = process.cwd();
  let publicDir = resolve('public');
  let outDir = resolve('dist');
  let building = false;
  let pages: SeoPage[] = [];
  let lastmod: (page: SeoPage) => string = () => '';
  const load = () => {
    pages = seoPages(loadCreatures(root));
    lastmod = lastModified(root);
  };
  const sizes = new Map<string, ImageInfo | undefined>();
  const images = (path: string) => {
    if (!sizes.has(path)) {
      try {
        sizes.set(path, imageInfo(readFileSync(join(publicDir, path))));
      } catch {
        sizes.set(path, undefined);
      }
    }
    return sizes.get(path);
  };
  return {
    name: 'dinoverse-seo',
    configResolved(config) {
      base = config.base;
      root = config.root;
      publicDir = config.publicDir;
      outDir = resolve(config.root, config.build.outDir);
      building = config.command === 'build';
      load();
    },
    transformIndexHtml(html) {
      // The build fills the markers per page in writeBundle; the dev server shows the home page's.
      if (building) return html;
      return renderPage(html, base, findSeoPage(pages, '/')!, images);
    },
    // `npm run dev` serves the same files, so the browser finds the manifest there too.
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const file = generatedFiles(base, pages, lastmod).find(
          ([name]) => request.url === `${base}${name}`,
        );
        if (!file) return next();
        response.setHeader('Content-Type', file[2]);
        response.end(file[1]);
      });
    },
    // `npm run preview` answers like GitHub Pages: `/browse` from browse.html, and 404.html (with a
    // 404 status) for an address with no file, instead of Vite's fallback to index.html.
    configurePreviewServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname);
        if (!path.startsWith(base) || path.endsWith('/') || /\.[a-z0-9]+$/i.test(path))
          return next();
        const page = join(outDir, `${path.slice(base.length)}.html`);
        const missing = !existsSync(page) && !existsSync(join(outDir, path.slice(base.length)));
        const file = existsSync(page) ? page : missing ? join(outDir, '404.html') : null;
        if (!file) return next();
        response.statusCode = missing ? 404 : 200;
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end(readFileSync(file));
      });
    },
    generateBundle() {
      for (const [fileName, source] of generatedFiles(base, pages, lastmod)) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
    writeBundle(options, bundle) {
      const index = bundle['index.html'];
      if (!index || index.type !== 'asset') throw new Error('The build has no index.html');
      const template = String(index.source);
      const dir = options.dir ?? outDir;
      for (const page of [...pages, notFoundPage()]) {
        const file = join(dir, pageFile(page));
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, renderPage(template, base, page, images));
      }
    },
  };
}
