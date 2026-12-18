import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { absoluteUrl, SITE } from '../src/site';
import { findSeoPage, notFoundPage, seoPages } from '../src/app/seo-pages';
import {
  browserConfig,
  generatedFiles,
  headTags,
  imageInfo,
  loadCreatures,
  pageContent,
  pageFile,
  renderPage,
  sitemapXml,
  structuredData,
  webManifest,
  CONTENT_MARKER,
  SEO_MARKER,
} from './seo';
import { PNG_ICONS, SPLASH_SCREENS, splashFile } from './icon-set';

const pages = seoPages(loadCreatures());
const page = (path: string) => findSeoPage(pages, path)!;
const home = page('/');
const rex = page('/creatures/tyrannosaurus-rex');
const tags = headTags('/', home);
const ldJson = (html: string) =>
  JSON.parse(html.match(/<script type="application\/ld\+json">(.*)<\/script>/)![1]!) as {
    '@graph': { '@type': string; itemListElement?: { item: string }[] }[];
  };
const publicFile = (file: string) => resolve('public', file);

describe('search and social metadata (ADR 0006, ADR 0009)', () => {
  it('gives search engines a title, a description of a sensible length and a canonical address', () => {
    expect(tags).toContain('<title>Dinoverse: Explore Dinosaurs in 3D and AR</title>');
    expect(SITE.description.length).toBeGreaterThanOrEqual(120);
    expect(SITE.description.length).toBeLessThanOrEqual(160);
    expect(tags).toContain(`<link rel="canonical" href="https://dinoverse.adrianeyre.co.uk/" />`);
  });

  it('gives link previews a title, description and absolute image on every network', () => {
    const image = 'https://dinoverse.adrianeyre.co.uk/og-image.jpg';
    for (const tag of [
      'property="og:title"',
      'property="og:description"',
      'property="og:url"',
      `property="og:image" content="${image}"`,
      'property="og:image:width" content="1200"',
      'property="og:image:height" content="630"',
      'property="og:image:alt"',
      'name="twitter:card" content="summary_large_image"',
      `name="twitter:image" content="${image}"`,
    ]) {
      expect(tags).toContain(tag);
    }
  });

  it('links every icon and splash screen under the base path, and every file exists', () => {
    for (const file of [
      'favicon.ico',
      'favicon.svg',
      'icons/favicon-32x32.png',
      'icons/favicon-96x96.png',
      'apple-touch-icon.png',
      'icons/apple-touch-icon-152x152.png',
      'icons/apple-touch-icon-167x167.png',
      'site.webmanifest',
      'icons/safari-pinned-tab.svg',
    ]) {
      expect(tags).toContain(`href="/${file}"`);
    }
    for (const screen of SPLASH_SCREENS) {
      expect(tags).toContain(`rel="apple-touch-startup-image"`);
      expect(tags).toContain(`href="/${splashFile(screen)}"`);
      expect(existsSync(publicFile(splashFile(screen))), splashFile(screen)).toBe(true);
    }
    for (const icon of PNG_ICONS) {
      const file = publicFile(icon.file);
      expect(existsSync(file), icon.file).toBe(true);
      expect(imageInfo(readFileSync(file))).toMatchObject({
        width: icon.width,
        height: icon.height,
      });
    }
  });

  it('writes valid, safe structured data', () => {
    const json = tags.match(/<script type="application\/ld\+json">(.*)<\/script>/)![1]!;
    expect(json).not.toContain('</');
    expect(JSON.parse(json)).toEqual(structuredData(home));
  });
});

describe('a page per route (ADR 0009)', () => {
  it('gives each Creature page its own title, description, canonical address and picture', () => {
    const html = headTags('/', rex, {
      url: absoluteUrl(rex.image!.path),
      alt: rex.image!.alt,
      width: 480,
      height: 270,
      type: 'image/webp',
    });
    expect(html).toContain('<title>Tyrannosaurus rex — Dinoverse</title>');
    expect(html).toContain(
      '<link rel="canonical" href="https://dinoverse.adrianeyre.co.uk/creatures/tyrannosaurus-rex" />',
    );
    expect(html).toContain(
      'property="og:url" content="https://dinoverse.adrianeyre.co.uk/creatures/tyrannosaurus-rex"',
    );
    expect(html).toContain(
      'property="og:image" content="https://dinoverse.adrianeyre.co.uk/images/thumbnails/tyrannosaurus-rex.webp"',
    );
    expect(html).toContain('property="og:image:width" content="480"');
    expect(html).toContain('name="robots" content="index, follow');
    expect(rex.description).toMatch(/^Tyrannosaurus rex, meaning ‘/);
    expect(html).toContain(`name="description" content="${rex.description}"`);
  });

  it('gives every indexable page a description that search results show whole', () => {
    const lengths = pages.map((entry) => entry.description.length);
    expect(Math.max(...lengths)).toBeLessThanOrEqual(160);
    expect(Math.min(...lengths)).toBeGreaterThanOrEqual(120);
    // Nearly all land in the 150 to 160 sweet spot.
    const sweet = lengths.filter((length) => length >= 150).length;
    expect(sweet / lengths.length).toBeGreaterThan(0.9);
    expect(new Set(pages.map((entry) => entry.path)).size).toBe(pages.length);
  });

  it('keeps personal pages out of search results', () => {
    for (const path of ['/settings', '/collection', '/journal', '/park', '/settings/questions']) {
      const html = headTags('/', page(path));
      expect(html).toContain('name="robots" content="noindex, follow"');
      expect(html).not.toContain('rel="canonical"');
    }
    const missing = headTags('/', notFoundPage());
    expect(missing).toContain('noindex');
    expect(missing).toContain('<title>Page not found — Dinoverse</title>');
    expect(missing).not.toContain('og:url');
  });

  it('describes a Creature and the way to it in structured data', () => {
    const graph = ldJson(headTags('/', page('/creatures/triceratops/size')))['@graph'];
    expect(graph.map((node) => node['@type'])).toEqual([
      'WebSite',
      'Person',
      'Thing',
      'WebPage',
      'BreadcrumbList',
    ]);
    expect(graph.at(-1)!.itemListElement!.map((item) => item.item)).toEqual([
      'https://dinoverse.adrianeyre.co.uk/',
      'https://dinoverse.adrianeyre.co.uk/browse',
      'https://dinoverse.adrianeyre.co.uk/creatures/triceratops',
      'https://dinoverse.adrianeyre.co.uk/creatures/triceratops/size',
    ]);
    expect(JSON.stringify(graph)).not.toMatch(/aggregateRating|review/i);
  });

  it('writes crawlable text with a heading and links, inside noscript', () => {
    const content = pageContent('/', page('/browse'));
    expect(content).toMatch(/^<noscript>/);
    expect(content).toContain('<h1>Browse Creatures</h1>');
    expect(content).toContain('<a href="/creatures/triceratops">Triceratops</a>');
    const template = `<head>${SEO_MARKER}</head><div id="root">${CONTENT_MARKER}</div>`;
    const html = renderPage(template, '/', rex);
    expect(html).toContain('<h1>Tyrannosaurus rex</h1>');
    expect(html).toContain('<a href="/creatures/tyrannosaurus-rex/size">');
    expect(() => renderPage('<head></head>', '/', rex)).toThrow(/marker/);
  });

  it('writes each page as <path>.html, so Pages serves it without a redirect', () => {
    expect(pageFile(home)).toBe('index.html');
    expect(pageFile(rex)).toBe('creatures/tyrannosaurus-rex.html');
    expect(pageFile(page('/creatures/tyrannosaurus-rex/quiz'))).toBe(
      'creatures/tyrannosaurus-rex/quiz.html',
    );
    expect(pageFile(notFoundPage())).toBe('404.html');
  });

  it('reads picture sizes from PNG, WebP and JPEG headers', () => {
    expect(imageInfo(readFileSync(publicFile('images/thumbnails/triceratops.webp')))).toEqual({
      width: 480,
      height: 270,
      type: 'image/webp',
    });
    expect(imageInfo(readFileSync(publicFile('og-image.jpg')))).toEqual({
      width: 1200,
      height: 630,
      type: 'image/jpeg',
    });
    expect(imageInfo(Buffer.from('not an image'))).toBeUndefined();
  });
});

describe('generated files', () => {
  const files = Object.fromEntries(
    generatedFiles('/', pages, () => '2026-12-17').map(([name, body]) => [name, body]),
  );

  it('writes a manifest with every Android icon, maskable and monochrome ones, and shortcuts', () => {
    const manifest = JSON.parse(webManifest('/')) as {
      start_url: string;
      prefer_related_applications: boolean;
      display_override: string[];
      icons: { src: string; sizes: string; purpose?: string }[];
      shortcuts: { name: string; url: string }[];
    };
    expect(manifest.start_url).toBe('/');
    expect(manifest.prefer_related_applications).toBe(false);
    expect(manifest.display_override).toContain('standalone');
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(
      expect.arrayContaining(['36x36', '48x48', '72x72', '96x96', '144x144', '192x192', '512x512']),
    );
    const purposes = manifest.icons.map((icon) => icon.purpose);
    expect(purposes.filter((purpose) => purpose === 'maskable')).toHaveLength(2);
    expect(purposes).toContain('monochrome');
    expect(manifest.shortcuts.map((shortcut) => shortcut.url)).toEqual([
      '/browse',
      '/games',
      '/quiz',
      '/lineup',
    ]);
    for (const icon of manifest.icons) {
      expect(existsSync(publicFile(icon.src.slice(1))), icon.src).toBe(true);
    }
    expect(files['site.webmanifest']).toBe(webManifest('/'));
  });

  it('lists every Windows tile in browserconfig.xml', () => {
    const xml = browserConfig('/');
    for (const element of [
      '<square70x70logo src="/icons/mstile-70x70.png"/>',
      '<square150x150logo src="/icons/mstile-150x150.png"/>',
      '<wide310x150logo src="/icons/mstile-310x150.png"/>',
      '<square310x310logo src="/icons/mstile-310x310.png"/>',
      `<TileColor>${SITE.themeColor}</TileColor>`,
    ]) {
      expect(xml).toContain(element);
    }
  });

  it('lists every indexable page in the sitemap, with Creature pictures and dates', () => {
    const xml = sitemapXml(pages, () => '2026-12-17');
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    expect(locs).toHaveLength(pages.filter((entry) => entry.index).length);
    expect(locs).toContain(absoluteUrl());
    expect(locs).toContain(absoluteUrl('creatures/triceratops'));
    expect(locs).not.toContain(absoluteUrl('settings'));
    expect(xml).toContain(
      '<image:loc>https://dinoverse.adrianeyre.co.uk/images/thumbnails/triceratops.webp</image:loc>',
    );
    expect(xml.match(/<lastmod>2026-12-17<\/lastmod>/g)).toHaveLength(locs.length);
    expect(files['robots.txt']).toContain(`Sitemap: ${absoluteUrl('sitemap.xml')}`);
  });
});
