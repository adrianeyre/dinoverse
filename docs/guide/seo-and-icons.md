# Search, sharing and icons

[Back to the README](../../README.md)

How Dinoverse tells search engines, social networks, messaging apps and devices about itself. Everything here is written at build time from a few source files, so the site's name, description, pictures and icons always match. The decisions are in [ADR 0006](../architectural-decision-record/0006-site-shell-footer-seo-and-real-world-map.md) and [ADR 0009](../architectural-decision-record/0009-path-routing-with-prerendered-pages-for-seo.md).

## Site metadata: `src/site.ts`

`src/site.ts` holds what the world is told about Dinoverse: the name, the address (`https://dinoverse.adrianeyre.co.uk/`), the repository and author, the tagline, a 150 to 160 character description, keywords, the locale (`en_GB`), the theme and background colours, and the social image (`og-image.jpg`, 1200 × 630, with its alt text). The build writes it into every page, the manifest and the sitemap; the footer and the page titles read it at runtime. Keep it free of browser-only code, because `scripts/seo.ts` imports it under Node.

## The build plugin: `scripts/seo.ts`

`scripts/seo.ts` is a Vite plugin (added in `vite.config.ts`). The built `index.html` has a `<!-- seo -->` marker in its head and a `<!-- seo-content -->` marker in its root, and the plugin fills them in for each page.

### One HTML file per page

`src/app/seo-pages.ts` lists every page worth finding: the home page, the main sections, each game, the Skeleton explorer pages, and every Creature's own page with its "How big?", "Who lived at the same time?", Mini quiz and (where it has one) colouring pages. The plugin writes `<path>.html` for each (`creatures/triceratops.html`; the home page stays `index.html`), about 550 small files. Each has:

- its own title (the same one the app sets) and a 150 to 160 character description, written from the Creature's data on Creature pages;
- a canonical address (no trailing slash) and robots rules;
- Open Graph and X card tags, using the Creature's thumbnail (with its real size) as the picture, or the site's social card;
- JSON-LD structured data: the WebSite, a WebPage, a BreadcrumbList and, on Creature pages, a `Thing` for the animal (no ratings or reviews);
- every icon link;
- a heading, a paragraph or two and links inside `<noscript>` in the app's root, which React replaces.

Personal pages (Settings, Question bank, My Collection, My Journal and My Dino Park) are written with `noindex` and left out of the sitemap. Saved creations (`/create/<id>`, `/volcano/<id>`) are not prerendered.

A new Creature gets its pages automatically. A new static route needs an entry in `seo-pages.ts`, and `src/app/seo-pages.test.ts` fails until it has one (or is skipped on purpose). Each page title there must match the route's own title; the same test checks it.

### The other files it writes

| File | What it is |
| --- | --- |
| `404.html` | Boots the app for any address with no file, so saved creations and mistyped addresses still work. It is `noindex`. GitHub Pages serves it with a 404 status. |
| `sitemap.xml` | Every indexable page with its picture. `lastmod` comes from git: a Creature's pages use the last commit to its content file, other pages the latest commit. CI checks out the full history (without file contents) so the dates are right. |
| `robots.txt` | Points crawlers at the sitemap. |
| `site.webmanifest` | The name, colours and icons for installing the site, plus shortcuts to Browse, Games, Quizzes and the Size lineup. |
| `browserconfig.xml` | Windows' pinned-site tiles. |

In the browser, `src/app/useHeadTags.ts` keeps the description, canonical link and `og:url` in step with the page on screen after moving between pages without a reload.

## Icons: `npm run icons`

`npm run icons` (`scripts/make-icons.ts`) makes every icon, iOS splash screen and the social preview image from the Dinoverse mark in `src/brand.ts`, rendering them with Playwright's Chromium. The full list is in `scripts/icon-set.ts`. It writes, under `public/`:

- `favicon.svg`, `favicon.ico` (16, 32 and 48) and `icons/favicon-{16,32,48,96}.png`;
- `apple-touch-icon.png` (180) and `icons/apple-touch-icon-{120,152,167}.png` for every iPhone and iPad;
- `icons/android-chrome-*.png` from 36 to 512 for every Android screen density, `icons/maskable-{192,512}.png` and `icons/monochrome-512.png` for Android themed icons;
- `icons/mstile-{70x70,150x150,310x150,310x310}.png`, all four Windows tile sizes;
- `icons/safari-pinned-tab.svg`;
- `icons/splash/apple-splash-*.png`, launch screens for current iPhones and iPads when Dinoverse is added to the home screen;
- `og-image.jpg`, the 1200 × 630 social preview card: the Dinoverse valley picture (`npm run scene`) with a frosted card holding the logo, "Explore dinosaurs in 3D and AR" and the site's promise. Run `npm run scene` first if the valley has changed.

Run it again whenever the logo in `src/brand.ts` or the colours change, and commit the results.

## Checking it

- `npm run build`, then look in `dist/` at a page such as `dist/creatures/triceratops.html`.
- `npm run preview` serves the pages as GitHub Pages does, including `404.html` with a 404 status.
- `scripts/seo.test.ts` and `src/app/seo-pages.test.ts` run with `npm test`.
