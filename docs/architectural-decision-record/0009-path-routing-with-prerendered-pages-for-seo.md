# Path routing, with a prerendered HTML page for every route

December 2026. Supersedes the routing consequence of ADR 0001 and the "one set of tags" part of ADR 0006.

With a hash router (ADR 0001), every address was `/#/…`, so search engines and link previews only ever saw the home page: one title, one description and one picture for the whole site. The owner wants the best search ranking possible.

We **switch to `createBrowserRouter`**, so every page has a real address such as `/creatures/triceratops`, and **prerender an HTML file for every page worth finding** at build time. `src/app/seo-pages.ts` lists them: the home page, the main sections, each game, the Skeleton explorer pages, and every Creature's own page with its "How big?", "Who lived at the same time?", Mini quiz and (where it has one) colouring pages. The Vite plugin in `scripts/seo.ts` writes `<path>.html` for each (`creatures/triceratops.html`; the home page stays `index.html`), from the built `index.html`, with:

- its own title (the same one the app sets), a 150 to 160 character description written from the Creature's data, a canonical address and robots rules;
- Open Graph and X card tags, using the Creature's thumbnail (with its real size) as the picture, or the site's social card;
- JSON-LD: the WebSite, a WebPage, a BreadcrumbList and, on Creature pages, a `Thing` for the animal (no ratings or reviews);
- a heading, a paragraph or two and links inside `<noscript>` in the app's root, which React replaces.

Personal pages (Settings, Question bank, My Collection, My Journal, My Dino Park) are prerendered with `noindex` and left out of the sitemap. Saved creations (`/create/:id`, `/volcano/:id`) are not prerendered.

**`404.html` boots the app.** GitHub Pages serves it, with a 404 status, for any address that has no file, so a saved creation or a mistyped address still opens the app, which shows the right page or its own Page not found. It is `noindex`.

**Old hash links keep working.** Before the router starts, `src/app/legacy-hash.ts` turns `/#/creatures/triceratops` into `/creatures/triceratops` with `history.replaceState`, so bookmarks, shared links and AR QR codes made before this change still open the right page.

In the browser, `src/app/useHeadTags.ts` keeps the meta description, canonical link and `og:url` in step with the page on screen after moving between pages without a reload.

## Considered options

- **Keep the hash router**: no build changes, but only one page could ever be found or previewed.
- **Copy `index.html` to `404.html` only** (the usual single-page-app workaround on Pages): every deep link would be a 404 to search engines, and every page would share one set of tags.
- **Server-side rendering of the whole app at build time**: the best text for crawlers, but the 3D viewer, saved state and lazy pages would all need to render in Node. Search engines run JavaScript, so the real content is indexed anyway; the prerendered head and `<noscript>` text cover link previews and the first crawl.

## Consequences

- Canonical addresses have no trailing slash (`/creatures/triceratops`), the same form the app's own links use. GitHub Pages serves `creatures/triceratops.html` at that address with a 200 and no redirect. A page and a longer address under it live side by side: `creatures/triceratops.html` beside the `creatures/triceratops/` folder that holds `quiz.html` and the rest.
- The build writes about 550 small HTML files (around 6 MB). A new Creature gets its pages automatically; a new static route needs an entry in `seo-pages.ts`, and `src/app/seo-pages.test.ts` fails until it has one (or is skipped on purpose).
- Every page title in `seo-pages.ts` must match the route's own title; the same test checks this.
- `npm run dev` serves the home page's tags on every address (Vite's history fallback). `npm run preview` answers like GitHub Pages: `/browse` from `browse.html`, and `404.html` with a 404 status for an address with no file.
- The sitemap's `lastmod` comes from git: a Creature's pages use the date of the last commit to its content file, and other pages the latest commit. CI checks out the full history (without file contents) so these dates are right.
