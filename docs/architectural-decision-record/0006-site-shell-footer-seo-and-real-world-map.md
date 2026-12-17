# Site shell, footer dialogs, search metadata and a real world map

December 2026. The site was overhauled to meet WCAG 2.2 Level AA, to be found and shared well, and to look like one product.

## Decisions

- **Design system.** `src/styles/tokens.css` keeps its token names, so every page picks up the new look: Baloo 2 headings over Nunito, softer "toy-like" shadows, a field-guide palette (parchment, fern green, amber). Every text pair is audited at 4.5:1 and every non-text pair at 3:1 by `src/styles/contrast.test.ts`. Fonts (`@fontsource`) and icons (`lucide-react`) are bundled, so ADR 0004 still holds.
- **Footer.** `src/components/footer/` holds the footer, a native `<dialog>` modal and a small, escaping Markdown renderer. The version opens `CHANGELOG.md`, and the policies are Markdown in `src/content/legal/`, each loaded as its own chunk. On screens at least 48rem wide and 36rem tall the footer is pinned (`position: sticky`) and publishes `--site-footer-height`; `scroll-padding-bottom` and bottom-fixed elements use it, so focus is never hidden behind it (WCAG 2.4.11). On smaller or zoomed screens it ends the page (WCAG 1.4.10).
- **The design credit links straight to GitHub.** At the owner's request it opens the source in a new tab without the Parent gate: the one exception to ADR 0004. Links inside the policies stay behind the gate.
- **Page titles.** Each route's `handle` names its page (`src/app/page-title.ts`). Layout sets `document.title` and announces the new title in a polite live region after moving to another page (WCAG 2.4.2, 4.1.3).
- **Search and sharing.** `src/site.ts` is the single source of truth. `scripts/seo.ts`, a Vite plugin, writes the title, description, canonical address, Open Graph and X card tags, JSON-LD and icon links into `index.html`, plus `site.webmanifest`, `browserconfig.xml`, `robots.txt` and `sitemap.xml`. Because the hash router (ADR 0001) means crawlers only see `/`, one set of tags covers every shared link. (Superseded by ADR 0009: every page now has its own address and tags.)
- **Domain.** The site is served at `https://dinoverse.adrianeyre.co.uk` (`public/CNAME`), so Vite's `base` is `/`.
- **Icons.** `src/brand.ts` draws the sauropod mark; `npm run icons` renders the favicon set, the Apple, Android (including maskable) and Windows icons, and the 1200 × 630 social image from it.
- **Real world map.** `npm run world-map` merges Natural Earth 1:110m countries (public domain, via `world-atlas`) into the seven continents, splits Russia at the Urals, projects them with the Natural Earth projection and writes plain SVG paths to `src/features/world/world-shapes.ts`. The map libraries never reach the browser. On phones the region buttons sit in a grid under the map, because seven buttons can't fit over it.
