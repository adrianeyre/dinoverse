# Content and assets

[Back to the README](../../README.md)

How to add Creatures and other content, how every asset is credited and licensed, and the tools that make thumbnails, sounds, colouring pages, 3D-print models, the world map and the valley picture. All content is JSON in `src/data/`, checked by the CI gates, so a mistake shows up before it reaches the site ([ADR 0005](../architectural-decision-record/0005-content-as-validated-json-with-ci-gates.md)).

## Adding a Creature

**Follow [Adding a Creature](../adding-a-creature.md)** (and open a "New Creature" issue from the template). It covers sourcing and licensing a model, normalising and compressing it, the AR GLB, the JSON entry, facts, audio, quiz questions, the thumbnail and every CI gate, with copy-pasteable commands.

A Creature is one file in `src/data/creatures/<id>.json` plus its models and pictures under `public/`. Every asset needs an entry in `src/data/credits.json`. Run `npm run check:gates` before you push. A new Creature gets its pages, prerendered page, sitemap entry and fact card automatically.

The tools for a new Creature:

- `npm run new:creature -- --id <id> --name <Name> --short <quiz-prefix> --credit <credit-id>` starts the entry and its Credits.
- `npm run models:find -- --q <words>` (or `--uid <uid>`) finds CC BY and CC0 source models and checks their licences on the Sketchfab API.
- `npm run audio:name -- --id <id> [--from recording.wav --author "Name"]` makes the name pronunciation MP3 (under 100 KB) and its Credit. Without `--from` it synthesises the name with espeak-ng; a family recording is better.
- `npm run audio:sounds -- --id <id>` (or `--all`) makes the Creature's call and footsteps from oscillators and seeded noise, so they are self-made and CC0. Needs ffmpeg.
- `npm run thumbnails [-- --id <id>]` renders the card thumbnail (`public/images/thumbnails/<id>.webp`) from the Life model with Playwright's Chromium and adds it to the Life model's Credit.
- `npm run colouring [-- --id <id>]` makes the Creature's colouring page (`public/images/colouring/<id>.svg`) from its self-made drawing and adds it to the "Colouring pages" Credit.
- `npm run print-models` rebuilds every 3D-print STL in `public/models/print/` from the AR GLBs with Blender: scaled, given a base, remeshed into one solid shell and decimated. `npm run check:print` checks them.

Facts, and the sources they were checked against, go in the [content log](../content-log.md).

### Models

The sourced models in `public/models/` are CC BY 4.0 or CC0 models, normalised to metres with their feet on the floor, then compressed with Meshopt (never Draco or KTX2, which need decoders from a CDN). Each Creature has a desktop GLB, a lighter LOD GLB and an AR GLB in `public/models/ar/`. How the T. rex and the other models were normalised and compressed is recorded in [`scripts/models/README.md`](../../scripts/models/README.md). The AR requirements are in the [AR launcher](../ar-launcher.md) notes and the PRD.

### Other content

- `src/data/questions.json`: quiz questions, with Easy and Expert wording.
- `src/data/statements.json`: Fact or Fib? sentences.
- `src/data/badges.json`: Badges and their unlock rules.
- `src/data/periods.json` and `src/data/regions.json`: the Timeline and the maps.
- `src/data/volcano-types.json`: Volcano Maker's six Volcano types.
- `src/content/legal/`: the footer's policies in Markdown. Update their "Last updated" date when you change them.

## Credits and licences

Every file in `public/models`, `public/audio` and `public/images` must be listed by a Credit in `src/data/credits.json`, with its licence, author, source and the changes we made (`npm run check:credits`). The Credits page shows them all, and links each licence's legal text, because CC BY requires it.

- **Licences used:** CC0 1.0, CC BY 4.0 and CC BY 3.0. A Credit needs a source address unless it is marked `"selfMade": true`.
- **Audio** must be CC0 or self-made, and small (`npm run check:audio`).
- **Read-aloud voices** are credited on the Credits page with their recordings and licences ([ADR 0007](../architectural-decision-record/0007-piper-read-aloud-voices-and-habitat-backdrops.md)).
- **Fonts** (Baloo 2, Nunito and OpenDyslexic, under the SIL Open Font Licence) are not listed; the licence does not require it.

## Other asset tools

| Command | What it makes |
| --- | --- |
| `npm run audio:ambient [-- --id <id>]` | The world map's ambient soundscapes: small, seamless MP3 loops in `public/audio/ambient/`, synthesised and CC0. Needs ffmpeg. |
| `npm run audio:volcano` | Volcano Maker's rumble, bubbling and boom sounds (self-made, CC0). |
| `npm run world-map` | The real world map in `src/features/world/world-shapes.ts`, from Natural Earth's 1:110m countries (public domain, packaged by `world-atlas`). Countries are merged into the seven continents in `regions.json`, Russia is split at the Urals, and each country keeps a friendly name for the map's tooltip. The result is plain SVG path data, so nothing is fetched at runtime. |
| `npm run icons` | Every icon, splash screen and the social preview image. See [Search, sharing and icons](seo-and-icons.md#icons-npm-run-icons). |
| `npm run measure:fps -- --headed` | Frame rates for the viewer, Size lineup, Dino Park and Volcano Maker. Results go in [performance](../performance.md). |

## The valley picture

The Dinoverse valley behind the top of every page (a lake, a smoking volcano, conifers, ferns and some of the Creatures) is rendered from code, not drawn or downloaded.

- `scripts/scene/hero_scene.py` builds the scene in Blender.
- `npm run scene` (`scripts/make-hero-scene.ts`) renders two shots: a landscape for wide screens and a portrait crop for phones. It then writes `public/images/scene/valley-wide-<width>.webp` (960, 1280, 1920, 2560 and 3840 px) and `public/images/scene/valley-tall-<width>.webp` (720, 1080 and 1440 px) with `cwebp`. The working PNGs stay in `node_modules/.tmp/scene/`.
- It needs **Blender 4.5 or later** and **cwebp** on the `PATH`. A full-quality pair of renders takes about half an hour on a fast GPU; `npm run scene -- --samples 32` makes a quick draft, and `-- --skip-render` re-encodes the last renders without rendering again.
- `SceneBackdrop` in `src/components/SceneBackdrop.tsx` serves the picture with a responsive `srcset`: the tall crop on upright screens, the wide one elsewhere. On Home it is the hero; on other pages it is a soft band behind the title. It is decoration, so it has no alt text and is hidden from assistive technology. The sizes live in `src/components/scene.ts`.
- The WebP files are credited in `credits.json` as `dinoverse-valley-scene`. Each source whose work appears in the picture (the six Creature models and the two ambientCG rock textures) lists the files too, so the CC BY authors are credited for it. If you add a Creature to the scene, add the files to its model's Credit as well.
