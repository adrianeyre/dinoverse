# Architecture

[Back to the README](../../README.md)

How Dinoverse is built and why. It is a static React app with no backend: content is JSON in the repository, the build writes plain files, GitHub Pages serves them and everything personal stays in the browser. The reasons behind each choice are in the [architectural decision records](../architectural-decision-record/) (ADRs), linked from each section below.

## The stack

| Part | What we use |
| --- | --- |
| UI | React 19 and TypeScript (strict), built with Vite |
| Routing | React Router, with `createBrowserRouter` |
| Saved state | Zustand, persisted to `localStorage` |
| 3D | three.js through react-three-fiber, `@react-three/drei` and `@react-three/postprocessing` |
| AR | Google's `<model-viewer>`, bundled and lazy-loaded |
| Content validation | Zod schemas |
| Read-aloud | Piper voices running on the device (ONNX Runtime WebAssembly and eSpeak NG phonemes), with on-device browser voices as a fallback |
| Icons and fonts | `lucide-react`, Baloo 2, Nunito and OpenDyslexic from `@fontsource`, all bundled |
| Tests | Vitest, React Testing Library, Playwright and axe-core |
| Hosting | GitHub Pages at <https://dinoverse.adrianeyre.co.uk> (`public/CNAME`) |

## How the code is organised

```
public/models/       compressed GLB files (public/models/ar/ for AR-optimised GLBs,
                     public/models/print/ for 3D-print STLs)
public/audio/        names, roars, ambient loops and UI sounds
public/images/       Creature pictures, thumbnails, habitats, the valley scene and printables
public/icons/        favicons, app icons and iOS splash screens
src/app/             routes (path-based, prerendered for search), layout, head tags and Home
src/components/      shared UI components (cards, shelves, the valley backdrop, the footer…)
src/features/        one folder per feature: viewer, dinosaurs, size, quiz, games, ar, world,
                     map, timeline, skeleton, collection, park, creative, volcano, printables,
                     science, settings
src/data/            content JSON plus its TypeScript types and runtime schema
src/content/legal/   the footer's policies, in Markdown
src/hooks/, src/lib/ shared hooks and helpers (speech, Piper, audio, saved-state storage)
src/styles/          design tokens (CSS custom properties) and base styles (see DESIGN.md)
src/site.ts          the site's name, address, description and social image
src/brand.ts         the Dinoverse logo, which the icons are made from
scripts/             CI gates, SEO build plugin, model, audio, icon and scene tooling
tests/e2e/           Playwright tests; tests/fixtures/ holds gate fixtures
```

The look is set out in [`DESIGN.md`](../../DESIGN.md) and the words in [`GLOSSARY.md`](../../GLOSSARY.md).

## Hosting

Dinoverse is a static site on public GitHub Pages, free, with no server, database or accounts ([ADR 0001](../architectural-decision-record/0001-static-site-on-public-github-pages.md)). The site sits at the root of its own domain, so the Vite `base` is `/`. GitHub Actions builds and deploys it; see [Quality and CI](quality-and-ci.md).

## Routing

Every page has a real address, such as `/creatures/triceratops` ([ADR 0009](../architectural-decision-record/0009-path-routing-with-prerendered-pages-for-seo.md)). The routes are in `src/app/routes.tsx`, and each route's `handle` names its page title (`src/app/page-title.ts`). Layout sets `document.title` and announces the new title to screen readers after moving between pages.

- **Prerendered pages.** At build time, `scripts/seo.ts` writes an HTML file for every page listed in `src/app/seo-pages.ts` (`creatures/triceratops.html`; the home page stays `index.html`), each with its own head tags and some crawlable text. GitHub Pages serves `creatures/triceratops.html` at `/creatures/triceratops` with no redirect. Canonical addresses have no trailing slash.
- **`404.html` boots the app**, so a saved creation (`/create/<id>`, `/volcano/<id>`) or a mistyped address still opens it, and the app shows the right page or its own Page not found.
- **Old `/#/…` links still work.** Before the router starts, `src/app/legacy-hash.ts` turns `/#/creatures/triceratops` into `/creatures/triceratops`, so old bookmarks, shared links and AR QR codes open the right page.
- **Head tags in the browser.** `src/app/useHeadTags.ts` keeps the description, canonical link and `og:url` in step with the page on screen.
- **State in the address.** Browse filters, the Home map's chosen continent and the Size lineup live in the query string, so Back and shared links work.
- **Lazy pages.** Heavier pages (Journal, Same time, Dino Park, Printables, Design a dinosaur, Paint mode, About the science, Volcano Maker and the Skeleton explorer) are split into their own chunks in `src/app/lazy-pages.tsx`, and each game loads only when it is played.

[Search, sharing and icons](seo-and-icons.md) covers what the prerendered pages contain.

## Saved state

All of a child's state is one versioned object in one `localStorage` key, `dinoverse` ([ADR 0001](../architectural-decision-record/0001-static-site-on-public-github-pages.md)). It lives in a single Zustand store (`src/lib/storage/store.ts`), and its shape is in `src/lib/storage/state.ts`.

- **Versioned with migrations.** When the shape changes, bump `SAVED_STATE_VERSION` and add a step to `migrations`. Older saves are migrated, and anything unreadable is cleaned rather than crashing the app.
- **Limits** keep it small, such as 8 Creatures in the Dino Park, 50 Creations, 50 Paintings and 20 Volcanoes.
- **Backups.** Settings can save the state as a JSON file and load it again (`src/lib/storage/backup.ts`). The file is made in the browser and never uploaded.
- **One door to storage.** A lint rule keeps every `localStorage` access inside `src/lib/storage`, and a test proves the rule works.
- **The Parent gate's unlock is never saved**; a reload locks it again.

Nothing personal ever goes into the repository: a child's name and height are typed in at runtime and stay in the browser.

## Content as validated JSON

All content is version-controlled JSON in `src/data/` ([ADR 0005](../architectural-decision-record/0005-content-as-validated-json-with-ci-gates.md)):

- `creatures/<id>.json`: one file per Creature (131 today).
- `credits.json`: a Credit for every model, picture and sound.
- `questions.json` and `statements.json`: quiz questions and Fact or Fib? sentences.
- `badges.json`, `periods.json`, `regions.json` and `volcano-types.json`.

`src/data/schema.ts` is the source of truth for the shape, and the CI gates check it on every pull request. Adding content is covered in [Content and assets](content-and-assets.md).

## No backend and no third-party requests

Fonts, scripts, models, icons and `<model-viewer>` are bundled with the site. There are no third-party embeds, analytics or ads, and every outbound link sits behind the Parent gate ([ADR 0004](../architectural-decision-record/0004-on-device-only-speech-and-no-third-party-requests.md)). The two documented exceptions are:

- the footer's "Website design" link, which opens the source on GitHub directly ([ADR 0006](../architectural-decision-record/0006-site-shell-footer-seo-and-real-world-map.md));
- the read-aloud voice models, downloaded once from Piper's voices on Hugging Face the first time a voice is used, pinned by revision, size and SHA-256, sent anonymously and then kept in the browser's Cache Storage ([ADR 0007](../architectural-decision-record/0007-piper-read-aloud-voices-and-habitat-backdrops.md)).

The world maps are SVG paths generated at build time, and the AR QR code is made in the browser, so neither fetches anything.

### Speech

Read-aloud uses one of six Piper neural voices (British, American or Irish English, male or female; British male by default), running in a Web Worker in `src/lib/piper/`. The text never leaves the device. Where Piper cannot run, read-aloud falls back to the device's own voices, but only on-device ones (`localService === true`). Sound goes through one shared audio engine (`src/lib/audio/`), so mute and volume apply to everything.

## The 3D viewer and AR

The main viewer is built with react-three-fiber, because it needs custom controls, Hotspots, the Life/Fossil toggle, habitats, the size views and the games ([ADR 0003](../architectural-decision-record/0003-r3f-viewer-with-model-viewer-ar-launcher.md)). three.js is only reached through a lazy import, so it never loads on the home page.

AR is launched through Google's `<model-viewer>`, lazy-loaded when an AR button is tapped. It hands off to Scene Viewer or WebXR on Android and AR Quick Look on iOS. Each Creature has lighter AR GLB files with the origin at the floor under its centre; USDZ for iOS is generated on the device rather than committed ([ADR 0002](../architectural-decision-record/0002-models-in-repo-under-a-size-budget.md)). On a computer, a QR code hands the page to a phone.

More detail:

- [AR proof of concept](../ar-proof-of-concept.md), [AR launcher](../ar-launcher.md) and the [AR device test matrix](../ar-device-matrix.md).
- Habitat backdrops: [ADR 0007](../architectural-decision-record/0007-piper-read-aloud-voices-and-habitat-backdrops.md).
- Volcano Maker's procedural, seeded volcanoes with shader lava, saved as parameters: [ADR 0008](../architectural-decision-record/0008-procedural-volcano-maker-with-shader-lava.md).

## Performance budget

From the PRD (section 10.4) and [performance measurements](../performance.md):

- **Targets:** orbiting at 60 fps on a mid-range laptop and at least 30 fps on the minimum tablet; the home page interactive in under about 3 s on home broadband.
- **Models:** under about 5 MB per compressed model, with a hard ceiling near 10 MB. Only the active model downloads; the other view is prefetched when the browser is idle.
- **Lighter LOD files** on phones, small tablets, low-memory devices, Save-Data or slow connections. The Size lineup always uses them.
- **Automatic quality fallback:** below 30 fps for three seconds in a row, the viewer drops the pixel ratio, turns shadows off and switches to LOD files.
- **Published site:** warn at 700 MB, fail at 900 MB (GitHub Pages caps sites at about 1 GB). Models are committed as normal files, not Git LFS ([ADR 0002](../architectural-decision-record/0002-models-in-repo-under-a-size-budget.md)).
- **Volcano Maker:** its own assets stay under 15 MB and its code is lazy-loaded.

`npm run check:size` enforces the size rules; `npm run measure:fps` records frame rates.

## Decision records

1. [Static site on public GitHub Pages, with all state in the browser](../architectural-decision-record/0001-static-site-on-public-github-pages.md)
2. [3D models live in the repo under a published-size budget](../architectural-decision-record/0002-models-in-repo-under-a-size-budget.md)
3. [react-three-fiber viewer, with `<model-viewer>` used only to launch AR](../architectural-decision-record/0003-r3f-viewer-with-model-viewer-ar-launcher.md)
4. [On-device speech voices only, and no third-party requests](../architectural-decision-record/0004-on-device-only-speech-and-no-third-party-requests.md)
5. [Content as version-controlled JSON, enforced by CI gates](../architectural-decision-record/0005-content-as-validated-json-with-ci-gates.md)
6. [Site shell, footer dialogs, search metadata and a real world map](../architectural-decision-record/0006-site-shell-footer-seo-and-real-world-map.md)
7. [Piper read-aloud voices, and photographic habitat backdrops](../architectural-decision-record/0007-piper-read-aloud-voices-and-habitat-backdrops.md)
8. [Volcano Maker: procedural, seeded volcanoes with shader lava, saved as parameters](../architectural-decision-record/0008-procedural-volcano-maker-with-shader-lava.md)
9. [Path routing, with a prerendered HTML page for every route](../architectural-decision-record/0009-path-routing-with-prerendered-pages-for-seo.md)

The [product requirements document](../product-requirements-document/dinoverse.md) describes what we are building and in which phase.
