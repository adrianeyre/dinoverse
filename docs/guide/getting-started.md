# Getting started

[Back to the README](../../README.md)

How to run Dinoverse locally, what every npm script does and what to try when something goes wrong. Dinoverse is a static site, so there is no server, database or account to set up: install the packages and start Vite.

## Prerequisites

- **Node.js 22 or later.** `.nvmrc` holds the version CI uses (26), so `nvm use` picks it up.
- **npm** (comes with Node). Use `npm ci` for a clean install that matches `package-lock.json`.
- **Optional tools**, only for making assets (see [Content and assets](content-and-assets.md)):
  - Playwright's Chromium (`npx playwright install chromium`) for end-to-end tests, thumbnails, icons and frame-rate measurements.
  - `ffmpeg` for the sound scripts.
  - `espeak-ng` for synthesised name pronunciations.
  - Blender (4.5 or later) for 3D-print models and the valley picture, and `cwebp` for the valley picture.

## Install and run

```sh
npm install
npm run dev          # start the app locally at http://localhost:3225/
npm run build        # build the static site into dist/
npm run preview      # serve dist/ at http://localhost:3225/
```

`npm run dev` and `npm run preview` both use **port 3225** (set as `PORT` in `vite.config.ts`, with `strictPort`, so Vite stops rather than picking another port). The end-to-end tests use the same port.

`npm run dev` serves the home page's search and social tags on every address. `npm run preview` answers like GitHub Pages: `/browse` comes from `browse.html`, and an address with no file gets `404.html` with a 404 status ([ADR 0009](../architectural-decision-record/0009-path-routing-with-prerendered-pages-for-seo.md)).

## Every npm script

### App

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts Vite's dev server with hot reload. |
| `npm run build` | Builds the static site into `dist/`, including a prerendered HTML file for every page, the sitemap and the manifest. |
| `npm run preview` | Serves `dist/` the way GitHub Pages does. |

### Checks

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint and Prettier (`prettier --check`, which covers Markdown too). |
| `npm run format` | Rewrites every file with Prettier. |
| `npm run typecheck` | TypeScript in strict mode. |
| `npm test` | Vitest and React Testing Library unit and component tests, including the gate scripts' tests. |
| `npm run test:watch` | Vitest in watch mode. |
| `npm run test:e2e` | Playwright end-to-end tests against the built site (run `npm run build` first). |
| `npm run validate:content` | CI gate 1: content matches the schema. |
| `npm run check:credits` | CI gate 2: every asset has a Credit. |
| `npm run check:ar-scale` | CI gate 3: AR models are the right size. |
| `npm run check:size` | CI gate 4: the published size budget (run after `npm run build`). |
| `npm run check:print` | CI gate 5: 3D-print files are solid and manifold. |
| `npm run check:audio` | CI gate 6: audio files are small and CC0 or self-made. |
| `npm run check:gates` | Gates 1, 2, 3, 5 and 6 in one go. Run it before you push. |

[Quality and CI](quality-and-ci.md) explains each gate.

### Content and asset tools

| Command | What it does |
| --- | --- |
| `npm run new:creature -- --id <id> --name <Name> --short <quiz-prefix> --credit <credit-id>` | Starts a new Creature's entry and its Credits. |
| `npm run models:find -- --q <words>` (or `--uid <uid>`) | Finds CC BY and CC0 source models and checks their licences on the Sketchfab API. |
| `npm run audio:name -- --id <id> [--from recording.wav --author "Name"]` | Makes a Creature's name pronunciation MP3 and its Credit. |
| `npm run audio:sounds -- --id <id>` (or `--all`) | Makes a Creature's self-made call and footsteps. |
| `npm run audio:ambient [-- --id <id>]` | Makes the world map's ambient soundscapes. |
| `npm run audio:volcano` | Makes Volcano Maker's rumble, bubbling and boom sounds. |
| `npm run thumbnails [-- --id <id>]` | Renders Creature card thumbnails from the Life models. |
| `npm run creatures-doc` | Regenerates the [Creature gallery](creatures.md) from the content and thumbnails. |
| `npm run colouring [-- --id <id>]` | Makes colouring pages from the self-made drawings. |
| `npm run print-models` | Rebuilds every 3D-print STL from the AR models with Blender. |
| `npm run world-map` | Regenerates the real world map from Natural Earth data. |
| `npm run scene [-- --samples 32]` | Renders the valley picture in Blender and writes its WebP sizes. |
| `npm run icons` | Makes every icon, iOS splash screen and the social preview image. |
| `npm run measure:fps -- --headed` | Measures frame rates in the viewer, Size lineup, Dino Park and Volcano Maker. |

[Content and assets](content-and-assets.md) has the details, and [Search, sharing and icons](seo-and-icons.md) covers `npm run icons`.

## Troubleshooting

- **"Port 3225 is already in use".** Another dev or preview server (perhaps from another copy of the repository) is running. Stop it, then try again. Vite will not quietly move to another port.
- **End-to-end tests test the wrong site.** Locally, Playwright reuses a server already listening on port 3225. If that server belongs to another copy of the repository, stop it first so Playwright starts `npm run preview` from this one.
- **End-to-end tests fail straight away.** Run `npm run build` first; the tests run against `dist/`. Install the browser with `npx playwright install chromium`.
- **The 3D viewer is slow or blank in headless runs.** Headless Chromium uses software WebGL (SwiftShader), which is much slower than a real GPU. Use `--headed` when measuring frame rates.
- **`npm run lint` fails on formatting.** Run `npm run format` (or `npx prettier --write <files>`) and check the diff.
- **A prerendered page test fails after adding a route.** Every static route needs an entry in `src/app/seo-pages.ts` with the same title as the route; see [Search, sharing and icons](seo-and-icons.md).
- **A gate fails.** The message names the file and the rule. [Quality and CI](quality-and-ci.md) explains each gate.
- **Saved progress looks wrong while developing.** Progress lives in the browser's `localStorage`. Reset it from Settings (behind the Parent gate) or clear the site's data in the browser.
