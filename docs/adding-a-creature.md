# Adding a Creature

This guide takes one new Creature from "we'd like an Allosaurus" to a merged pull request. It follows the asset pipeline in PRD §10.3 and the checklist in PRD §18, and uses only the scripts in this repo. Follow the steps in order. Each step says what to run, what you should see, and what to write down.

The worked example all the way through is **Allosaurus**, added by following this guide (see the [dry-run log](#dry-run-log-allosaurus) at the end). Swap in your own Creature's id and numbers.

Words such as Creature, Life view, Hotspot and Credit are used as defined in [`GLOSSARY.md`](../GLOSSARY.md).

## Contents

1. [Before you start](#1-before-you-start)
2. [Choose the id and file names](#2-choose-the-id-and-file-names)
3. [Find a source model](#3-find-a-source-model)
4. [Check the licence](#4-check-the-licence)
5. [Download the original safely](#5-download-the-original-safely)
6. [Normalise](#6-normalise)
7. [Make the variants (desktop, level of detail, AR)](#7-make-the-variants)
8. [Compress](#8-compress)
9. [Check the AR GLB](#9-check-the-ar-glb)
10. [Copy the finished files into the repo](#10-copy-the-finished-files-into-the-repo)
11. [Start the Creature entry](#11-start-the-creature-entry)
12. [Write the facts and the content log](#12-write-the-facts-and-the-content-log)
13. [Fill in the rest of the entry](#13-fill-in-the-rest-of-the-entry)
14. [Picture and footprint](#14-picture-and-footprint)
15. [Hotspots](#15-hotspots)
16. [Quiz questions](#16-quiz-questions)
17. [Name audio and Creature sounds](#17-name-audio-and-creature-sounds)
18. [Thumbnail](#18-thumbnail)
19. [Colouring page](#19-colouring-page)
20. [3D-print file](#20-3d-print-file)
21. [Paint regions (optional)](#21-paint-regions-optional)
22. [Other games (optional)](#22-other-games-optional)
23. [Credits](#23-credits)
24. [Run every check](#24-run-every-check)
25. [Look at it in the app](#25-look-at-it-in-the-app)
26. [Open the pull request and the HITL issue](#26-open-the-pull-request-and-the-hitl-issue)
27. [Script reference](#script-reference)
28. [Dry-run log: Allosaurus](#dry-run-log-allosaurus)

## 1. Before you start

**Open a "New Creature" issue** from the GitHub issue template (`.github/ISSUE_TEMPLATE/new-creature.md`). Its checkboxes are the PRD §18 checklist, so tick them as you go.

**Tools** (all free):

| Tool | Used for | Check it works |
|---|---|---|
| Node.js 22+ and `npm ci` | every `npm run` script | `node --version` |
| Blender 5.3 | normalising, variants, hotspots, print files | `blender --version` |
| `@gltf-transform/cli` 4.5 | compressing and inspecting GLBs | `npx @gltf-transform/cli --version` |
| ffmpeg and espeak-ng | name audio (and Creature sounds) | `ffmpeg -version`, `espeak-ng --version` |
| Playwright's Chromium | thumbnails | `npx playwright install chromium` |

The commands below use one short name for the folder of Blender scripts. Set it once in your shell, from the repo root:

```sh
P="$PWD/scripts/models/blender"
```

Commands are written out in full (`blender -b --factory-startup -P …`, `npx @gltf-transform/cli …`). `scripts/models/README.md` shortens them to `$B -P …` and `npx @gltf-transform/cli …`, which works in bash but not in zsh (the macOS default), because zsh does not split a variable into words.

**Keep downloads out of the repo.** Make a scratch folder outside the repo, with one new, empty folder per download, and do all the model work there. Only copy finished, checked files into `public/`.

```sh
mkdir -p ~/dino-work/meta ~/dino-work/dl-allosaurus ~/dino-work/work
```

Downloaded models are untrusted data. Never run a script that lives inside a download folder, and run any Python that reads downloaded files with `python3 -I`. The Blender scripts in this repo only read the GLB you pass them.

## 2. Choose the id and file names

The id is lower-case kebab-case and is used everywhere. For Allosaurus it is `allosaurus`. Pick a short name for quiz ids too (`allo` gives `q-allo-001`).

| What | Path (under `public/` unless shown) |
|---|---|
| Creature entry | `src/data/creatures/allosaurus.json` (the file name must match the id) |
| Life model (desktop) | `models/allosaurus-life.glb` |
| Life model, level of detail | `models/allosaurus-life-lod.glb` |
| AR model | `models/ar/allosaurus-life-ar.glb` |
| Fossil models, if any | `models/allosaurus-fossil.glb`, `-fossil-lod.glb`, `ar/allosaurus-fossil-ar.glb` |
| 3D-print file | `models/print/allosaurus-life.stl` |
| Picture (card fallback, games) | `images/creatures/allosaurus.svg` |
| Footprint | `images/footprints/allosaurus.svg` |
| Thumbnail | `images/thumbnails/allosaurus.webp` (made by a script) |
| Colouring page | `images/colouring/allosaurus.svg` (made by a script) |
| Name audio | `audio/names/allosaurus.mp3` (made by a script) |

`npm run new:creature` (step 11) prints this list for your id.

## 3. Find a source model

We use free models only (PRD §10.1): Sketchfab models licensed **CC0** or **CC BY**, museum scans (Smithsonian Open Access is CC0), and CC0 packs for props.

Sketchfab only lets you download when you are logged in, so the unchanged originals come from the **Objaverse 1.0** mirror on Hugging Face (`allenai/objaverse`), which holds about 800,000 Sketchfab uploads up to about 2022. Download its index once:

```sh
curl -sSL -o ~/dino-work/meta/object-paths.json.gz \
  https://huggingface.co/datasets/allenai/objaverse/resolve/main/object-paths.json.gz
```

Then search. `models:find` asks the public Sketchfab API for CC BY and CC0 models, says which are in Objaverse, and warns about anything a human should look at:

```sh
npm run models:find -- --q allosaurus --paths ~/dino-work/meta/object-paths.json.gz
npm run models:find -- --q "allosaurus skeleton" --paths ~/dino-work/meta/object-paths.json.gz
```

Each line shows the licence (`by` or `cc0`), uid, name, author, triangles, date, `OBJAVERSE` if it can be downloaded, and any warnings. Pick:

- **A Life model**: one animal (not a scene), a realistic, current reconstruction where possible, ideally standing with its mouth closed or slightly open. 20k to 300k triangles is easy to work with.
- **A Fossil model, if one exists**: a complete skeleton, ideally a museum scan. If there is none, the Creature has a Life view only (PRD §10.5) and that is fine.

Write the candidates and the reasons you rejected the others in the issue.

**No usable source model?** If no CC BY or CC0 model is good enough, the Creature can have a self-made procedural model instead. Add a spec to `scripts/models/blender/procedural/specs.py` and run `build.sh` (see "The hundred procedural Creatures" in `scripts/models/README.md`). That replaces steps 4–10 and the drawing in step 14. The model Credit is then `selfMade: true`, `CC0 1.0`. Then run `python3 scripts/models/blender/procedural/skeleton_plans.py` so the Creature gets a skeleton in Fossil Dig and Build a Dinosaur (a Creature with a sourced model needs a plan added to `OTHERS` in that script first), and add a fact and a fib for it to `src/data/statements.json` for Fact or Fib?.

## 4. Check the licence

For each model you will use, read its metadata from the Sketchfab API:

```sh
npm run models:find -- --uid 6c5142e093a147bdb86e0eeb837b476c --paths ~/dino-work/meta/object-paths.json.gz
```

Use the model only if **all** of these are true (PRD §10.2):

- The licence is **CC BY** (any version) or **CC0**. Never NC (NonCommercial), ND (NoDerivatives) or SA (ShareAlike), because we change the models and offer print copies.
- It has **no NoAI tag**. `models:find` warns about this; respect it even if the licence is fine.
- It is **not ripped from a game or film**. `models:find` warns when the name or tags mention games or films (for example _Jurassic World_, _ARK_). A warning means "look at the model page and the author's other work by eye", not "rejected": many artists tag their own sculpts with film names.
- You can name the author and link the page.

Write down: title, author (display name and username), page URL (`https://sketchfab.com/3d-models/<uid>`), licence, and the date you checked. These go into the Credit (step 23) and `scripts/models/README.md`.

Re-check the licence on the page before release, because terms can change.

## 5. Download the original safely

The download path comes from `models:find` (the `objaverse:` line). Download into its own new, empty folder:

```sh
cd ~/dino-work/dl-allosaurus
curl -sSL -o allosaurus-source.glb \
  https://huggingface.co/datasets/allenai/objaverse/resolve/main/glbs/000-124/6c5142e093a147bdb86e0eeb837b476c.glb
file allosaurus-source.glb       # should say "glTF binary model, version 2"
```

Look at it before doing anything else. `preview.py` renders side, front and top pictures and lists every mesh part:

```sh
cd ~/dino-work/work
blender -b --factory-startup -P "$P/preview.py" -- ../dl-allosaurus/allosaurus-source.glb src --labels
```

Open `src-side.png`, `src-front.png` and `src-top.png`. The side view looks from the right-hand side, with the head on the left once the model faces the right way. Note:

- Which way the head points (in Blender axes: `-y`, `+y`, `-x` or `+x`).
- Any parts to drop (ground, rocks, a second animal, a backdrop). Use the `MESH` lines to get their names.
- Whether it is rigged and posed by an animation (the info lines mention an armature and actions).

## 6. Normalise

Normalising makes the model match every other Creature: metres, head towards glTF **+Z** (Blender −Y), length equal to `size.lengthM` along Z, lowest point on **y = 0**, origin at the ground under the centre, one mesh, opaque materials and no material extensions.

First decide the **length** in metres from your sources (step 12 explains the sources). For a long-tailed animal it is nose to tail tip.

Use the general normaliser in `blender/hero-dpp/normalise.py`:

```sh
blender -b --factory-startup -P "$P/hero-dpp/normalise.py" -- \
  ../dl-allosaurus/allosaurus-source.glb allo_master.glb 8.5 --head -y --name Allosaurus
```

Options:

| Option | When to use it |
|---|---|
| `--head auto\|+x\|-x\|+y\|-y` | Which way the head points in the source (Blender axes). `auto` guesses; give it explicitly if the preview says so. |
| `--keep REGEX` | Keep only mesh parts whose names match (drop ground, extra animals). |
| `--action NAME --frame N` | Rigged models: bake the pose from this animation frame. |
| `--roll DEG` | Bank the model (for gliding poses such as Pteranodon). |

Other scripts for special cases (see `scripts/models/README.md` for worked examples):

- `blender/creature/normalise_life.py`: also straightens a curled tail (`--straighten-tail`), drops parts by name (`--drop-objects`), and removes specular maps (`--strip-specular`).
- `blender/hero/normalise.py`: masks alpha textures (feathers) and cleans stray parts of skeletons.
- `blender/hero-dpp/lower_neck.py`, `subdivide.py`, `bake_colours.py`: lower a raised neck, smooth a low-poly sculpt, and bake vertex colours into textures (needed for AR).

Check the result:

```sh
blender -b --factory-startup -P "$P/preview.py" -- allo_master.glb n
```

The `BOUNDS` line must show the length along z (here −4.25 to 4.25, so 8.5 m) and a minimum y of 0. In `n-side.png` the head is on the left and the feet stand on the bottom edge of the model.

## 7. Make the variants

`blender/variant.py` makes three copies at different budgets. Arguments: input, output, target triangles, maximum texture size, minimum loose-part size (0 keeps everything; use 30 to 60 for skeletons to drop specks), length in metres, and optionally `JPEG` to store textures as JPEG.

```sh
blender -b --factory-startup -P "$P/variant.py" -- allo_master.glb v_allo_full.glb 120000 1024 0 8.5
blender -b --factory-startup -P "$P/variant.py" -- allo_master.glb v_allo_lod.glb  25000  512  0 8.5
blender -b --factory-startup -P "$P/variant.py" -- allo_master.glb v_allo_ar.glb   60000  1024 0 8.5
```

Budgets (PRD §10.4, §8.10.5):

| File | Triangles | Textures | Compressed size |
|---|---|---|---|
| Desktop (`-life.glb`) | up to about 150k (1000000 keeps all, for light sources) | 1024 px | under about 5 MB, ideally 2 MB or less |
| Level of detail (`-life-lod.glb`) | about 25k | 512 px | under 0.5 MB |
| AR (`-life-ar.glb`) | 50k to 100k (60k is our usual) | 1024 px | under 5 MB, hard ceiling 10 MB |

Skeletons are bigger: see the T. rex Fossil numbers in `scripts/models/README.md`.

## 8. Compress

Desktop and level-of-detail files use **Meshopt** geometry compression, quantisation and **WebP** textures. The viewer has the decoders built in. Draco and KTX2 are never used, because they need decoders from a CDN (ADR 0004).

AR files use **no extensions at all**, because AR Quick Look and Scene Viewer do not all support them (PRD §8.10.5). Their textures are made JPEG instead, to keep them small.

```sh
npx @gltf-transform/cli optimize v_allo_full.glb allosaurus-life.glb     --compress meshopt --simplify false --texture-compress webp --texture-size 1024
npx @gltf-transform/cli optimize v_allo_lod.glb  allosaurus-life-lod.glb --compress meshopt --simplify false --texture-compress webp --texture-size 512
npx @gltf-transform/cli optimize v_allo_ar.glb   ar_tmp.glb              --compress false --simplify false --texture-compress auto --texture-size 1024 --sparse false
npx @gltf-transform/cli jpeg ar_tmp.glb allosaurus-life-ar.glb --quality 85 --formats '*'
```

If a texture needs transparency (feathers, eyes with alpha), keep it PNG: use `--formats png --pattern '<image name>'` on `jpeg` to convert only the others.

Each command prints the old and new size. Check what you made:

```sh
npx @gltf-transform/cli inspect allosaurus-life.glb      # extensionsUsed: EXT_meshopt_compression, EXT_texture_webp, KHR_mesh_quantization
npx @gltf-transform/cli inspect allosaurus-life-ar.glb   # extensionsUsed: none
```

In the `SCENES` table, `renderVertexCount` divided by 3 is the number of triangles, and `bboxMin`/`bboxMax` should match your length and y = 0.

## 9. Check the AR GLB

The AR file must (PRD §8.10.5, AR6):

- be in metres, face +Z, with feet on y = 0 and the origin under the centre (done by steps 6 and 7);
- be within **±5%** of `size.lengthM` along Z (CI gate 3);
- be under 5 MB, with at most 100k triangles, and use no Draco, Meshopt, KTX2, WebP or quantisation extensions.

`npm run check:ar-scale` checks all of these once the entry exists (step 24). It prints each Creature's measured length and its Table-top size (about 60 cm). Until then, `npx @gltf-transform/cli inspect` above shows the size, triangles and extensions.

A real-phone test (iPhone with on-device USDZ, and an Android phone) cannot be done in CI. It goes in a HITL issue (step 26).

## 10. Copy the finished files into the repo

Copy only the three finished files (plus Fossil files, if any):

```sh
cp allosaurus-life.glb allosaurus-life-lod.glb public/models/   # from the repo root, with the paths to ~/dino-work/work
cp allosaurus-life-ar.glb public/models/ar/
```

Write the commands you ran into `scripts/models/README.md` under a heading for the Creature, with the sources, rejected candidates and a size table. That file is the record of how each model was made. If you needed a Creature-specific Blender script, put it in its own folder, for example `scripts/models/blender/allosaurus/`.

## 11. Start the Creature entry

`new:creature` writes `src/data/creatures/<id>.json` and adds two Credits to `src/data/credits.json`: the Life model (still to fill in) and the self-made picture.

```sh
npm run new:creature -- --id allosaurus --name Allosaurus --short allo \
  --credit pusztaiandras-allosaurus --uid 6c5142e093a147bdb86e0eeb837b476c \
  --author "PAndras (PusztaiAndras)" --licence "CC BY 4.0"
```

Credit ids for sourced models are `<author>-<model>` in kebab-case. The entry is deliberately incomplete: text is empty and sizes are 0, so the validator lists exactly what is left.

```sh
npm run validate:content
```

You will see a list such as `allosaurus.json [allosaurus] meaning: must not be empty`. Work through steps 12 to 23 until it is clean. The schema in [`src/data/schema.ts`](../src/data/schema.ts) is the source of truth for every field.

Some cross-checks (quiz ids, periods, regions) only run once the entry matches the schema, so new errors can appear after you fix the first ones. That is expected.

## 12. Write the facts and the content log

Every published fact is checked against **at least two reputable sources** (PRD §9.3). Our usual pair is the Natural History Museum's [Dino Directory](https://www.nhm.ac.uk/discover/dino-directory/) (**NHM**) and the Creature's Wikipedia article (**WP**), used for the peer-reviewed studies it cites. Museum and university pages are good extras.

Write, in the entry's `facts`:

- **Easy**: 3 to 4 short sentences, no jargon.
- **Expert** (the default Level): 3 to 4 richer facts with real scientific words, each explained the first time (for example "serrated (saw-like)").

Then add a section to [`docs/content-log.md`](content-log.md), above "Fact or Fib? statements", copying the layout of the other Creatures:

- **Sources** list with links.
- **Quick facts** table: meaning, pronunciation, period, regions, diet, length, height, weight, speed, scores, colour, sound, each with the sources.
- **Did you know? (Easy)** and **(Expert)** tables, one row per fact.
- **Hotspots** and **Quiz questions** tables.
- **Models**: what the model shows and what is uncertain.

Where the sources disagree, choose a sensible value, write the range from each source, and say which you chose. Where there is no source (a height, say), measure it on the normalised model and write "Estimate: measured on the finished Life model". Speeds are always estimates and get an Honesty label.

## 13. Fill in the rest of the entry

| Field | What to put |
|---|---|
| `name`, `nickname` | Scientific name; nickname only if children know it by one (`T. rex`) |
| `pronunciation.text` | Capitals for the stressed part: `AL-oh-SAW-rus` (`audio` is added in step 17) |
| `meaning` | What the name means, capital first letter |
| `group` | `dinosaur`, `pterosaur` or `marine reptile` (label non-dinosaurs correctly) |
| `diet` | `carnivore`, `herbivore`, `omnivore` or `piscivore` |
| `period` | A name from `src/data/periods.json`, such as `Late Jurassic` |
| `mya` | `from` (older) and `to`, in millions of years ago |
| `regions` | Names from `src/data/regions.json` (continents) |
| `size` | `lengthM` (the model length), `heightM`, `weightKg` |
| `stats` | `speedKph`; `biteForce` and `armour` from 0 to 5, compared with the roster (T. rex bite 5, Ankylosaurus armour 5) |
| `confidence` | `colour` and `sound` (and `posture` if debated): `known`, `likely`, `speculative` or `unknown` |
| `image` | Step 14 |
| `footprint` | Step 14 (optional, but the footprint games use it) |
| `models` | `life.file`, `life.lod`, `life.credit`; `life.print` after step 20; `fossil` and `aligned: true` only with a matching skeleton |
| `hotspots` | Step 15 |
| `quiz` | Three question ids (step 16) |
| `tags` | For example `popular`, `theropod`, `sauropod`, `armoured`, `feathered`. Do **not** add `hero`: that tag is only for the first ten Creatures (it chooses what Printables selects by default). |
| `ar` | `life.glb` (and `fossil.glb`); `notes` saying the source, length and facing, that the AR file has no extensions, and whether it has been tested on a real device |
| `thumbnail` | Added by step 18 |

## 14. Picture and footprint

Every Creature has a **self-made** side-on drawing at `public/images/creatures/<id>.svg`. It is the card fallback, the no-WebGL fallback and the picture in several games, and the colouring page is made from it. Copy the style of the others: `viewBox="0 0 640 360"`, a `#f4ead5` background `rect`, a ground `ellipse`, the body as filled paths with a dark stroke, the head on the **right**, and a `<title>`. Draw it yourself; never trace a photo or someone else's art.

The footprint at `public/images/footprints/<id>.svg` uses `viewBox="0 0 200 220"` and one filled shape. Its `alt` text describes the footprint **without** naming the Creature, because the footprint games ask "whose footprint is this?". Add the file to the `dinoverse-footprints` Credit's `files`.

The picture's Credit (`dinoverse-<id>-image`) was added by `new:creature`.

## 15. Hotspots

Hotspots are tappable markers with one short fact each (3 is plenty). Their `position` is in the model's own coordinates: glTF axes in metres, x to the Creature's left, y up, z forward (the head end is +z).

`blender/hero-dpp/hotspots.py` finds points on the surface from simple probes in a JSON file:

| Probe | Finds |
|---|---|
| `{"side": [z, y]}` | the outermost +x surface point near (z, y), for legs, arms, claws |
| `{"top": [z]}` | the highest point of the slice at z, for crests, horns, plates |
| `{"topx": [x]}` | the highest point of the slice at x, for wings |
| `{"front": [y]}` | the front-most point near height y, for snouts and teeth |
| `{"highest": []}` | the highest point of the whole model |

Add `"tol"` (slice half-width in metres, default 0.1) to make a probe narrower or wider. Read rough z and y values off `n-side.png` (the picture is `length × 1.1` metres wide and centred on the model).

```sh
echo '{"horns":{"top":[3.55],"tol":0.08},"teeth":{"front":[2.0],"tol":0.15},"claws":{"side":[2.2,1.25],"tol":0.2}}' > allo_probes.json
blender -b --factory-startup -P "$P/hero-dpp/hotspots.py" -- public/models/allosaurus-life.glb allo_probes.json allo_hotspots.json
```

It prints `HOTSPOTS {"horns": [0.14, 2.63, 3.62], ...}`. Copy each position into the entry:

```json
{ "id": "horns", "label": "Horns", "view": "life", "position": [0.14, 2.63, 3.62], "fact": "It had a small horn above and in front of each eye..." }
```

Use `"view": "life"` or `"fossil"` for a marker on one model only. Check the markers on the Creature page (step 25). Hotspot facts go in the content log too.

## 16. Quiz questions

Add three questions to `src/data/questions.json` with the ids from the entry's `quiz` (`q-allo-001` to `q-allo-003`). Each has `creatures`, an `easy` and an `expert` variant (text, 2 to 6 options, the answer copied exactly from the options) and a `hint`. A good set is one question about how it looked, one about how it lived, and one about when it lived. Copy an existing Creature's questions for the shape:

```json
{
  "id": "q-allo-003",
  "creatures": ["allosaurus"],
  "easy": { "text": "When did Allosaurus live?", "options": ["Jurassic", "Cretaceous", "Ice Age"], "answer": "Jurassic" },
  "expert": { "text": "In which part of the Mesozoic Era did Allosaurus live?", "options": ["Late Jurassic", "Late Triassic", "Late Cretaceous"], "answer": "Late Jurassic" },
  "hint": "It lived at the same time as Stegosaurus."
}
```

Picture questions (`picture` or `optionPictures`) are optional; each picture needs a Credit that lists its file. The Big quiz also makes questions automatically from the entry's data, so the numbers in the entry must be right.

## 17. Name audio and Creature sounds

**Name audio** (PRD F3): a recording of a grown-up saying the name is best. Record a WAV, then:

```sh
npm run audio:name -- --id allosaurus --from ~/recordings/allosaurus.wav --author "A Dinoverse parent"
```

Until then, synthesise it with espeak-ng (CC0, released as self-made):

```sh
npm run audio:name -- --id allosaurus
npm run audio:name -- --id allosaurus --text "Allo saurus"   # if espeak-ng says it oddly, spell it out
```

It writes `public/audio/names/allosaurus.mp3` (it must be under 100 KB), sets `pronunciation.audio` and adds a `dinoverse-allosaurus-name-audio` Credit. Listen to it.

**Creature sounds** (PRD §8.9, optional): a self-made call and footsteps. Make them with:

```sh
npm run audio:sounds -- --id allosaurus
npm run check:audio
```

This adds the files under `public/audio/`, the optional sounds field in the entry and their Credit. Sounds are always speculative, so keep `confidence.sound` at `speculative` (or `likely` only with real evidence, as for Parasaurolophus) so the Honesty label shows.

## 18. Thumbnail

The card picture is rendered from the Life model in a headless browser:

```sh
npm run thumbnails -- --id allosaurus
```

It writes `public/images/thumbnails/allosaurus.webp`, sets the entry's `thumbnail` and adds the file to the Life model's Credit. Open the WebP and check the whole Creature is in the picture. It uses its own random port, so it is safe to run alongside a dev server.

## 19. Colouring page

```sh
npm run colouring -- --id allosaurus
```

It turns the picture from step 14 into `public/images/colouring/allosaurus.svg` (white fills, thick outlines) and adds it to the `dinoverse-colouring-pages` Credit. Open it and check the outline is closed and nothing important disappeared.

## 20. 3D-print file

Only when the model's licence is CC0 or CC BY (PRD C6). Add a line for the Creature to the list in `scripts/models/blender/print/make_all.sh` (`base` for standing animals, `stand` for flying poses; `0.5` inflate for skeletons), then build just that file:

```sh
blender -b --factory-startup -P scripts/models/blender/print/make_print.py -- \
  public/models/ar/allosaurus-life-ar.glb public/models/print/allosaurus-life.stl 150 0.6 60000 base 0
```

(`npm run print-models` rebuilds every print file and takes much longer.) The output must end with `non_manifold 0`. Then:

- add `"print": "models/print/allosaurus-life.stl"` to `models.life` in the entry;
- add the STL to the model Credit's `files`, set `"print3d": true`, and add the print copy to `modifications`;
- add a row to the 3D-print table in `scripts/models/README.md`.

`npm run check:print` checks the file is one watertight solid, 50 to 250 mm long.

## 21. Paint regions (optional)

Paint mode (PRD C2) is turned on by a `paint` block, today only on T. rex. It names the skin materials that can be painted (see the `MESH` lines from `preview.py --labels` for material names) and the parts, each with boxes in model metres; exactly one part has no boxes and takes the rest. Copy the T. rex entry. Part ids must not change once released, because saved Paintings use them.

## 22. Other games (optional)

New Creatures join Browse, search, filters, the size lineup, Memory Match, Top Trumps, Guess the Dino, Diet Sorting, My Dino Park, the timeline and the map automatically from their entry. A few extras are written by hand and are optional:

- **Fact or Fib?** statements in `src/data/statements.json` (game G6), logged in the content log's Fact or Fib section.
- **Diet Sorting teeth**: the teeth picture comes from `diet`. If the Creature had unusual teeth, it needs an entry in `TEETH_BY_CREATURE` in `src/features/games/diet-sorting/logic.ts`.
- **Fossil Dig and Build a Dinosaur** skeletons are self-drawn in `src/features/games/skeletons/skeletons.ts`; only some Creatures have one.

## 23. Credits

Every file under `public/models`, `public/audio` and `public/images` must be listed in exactly one Credit in `src/data/credits.json` (CI gate 2), and the Credits page and the "Model by…" line read from it.

Finish the model Credit that `new:creature` started:

```json
{
  "id": "pusztaiandras-allosaurus",
  "title": "Allosaurus (used for the Allosaurus Life view)",
  "author": "PAndras (PusztaiAndras)",
  "sourceUrl": "https://sketchfab.com/3d-models/allosaurus-6c5142e093a147bdb86e0eeb837b476c",
  "licence": "CC BY 4.0",
  "modifications": "Rescaled to 8.5 m long, facing +Z ... decimated ... textures re-encoded ... Meshopt compression ...",
  "files": ["models/allosaurus-life.glb", "models/allosaurus-life-lod.glb", "models/ar/allosaurus-life-ar.glb"],
  "print3d": true
}
```

`licence` is written as `CC BY 4.0`, `CC BY 3.0` or `CC0 1.0`. `modifications` lists every change (PRD §10.2 rule 6). The thumbnail and print file are added to `files` by steps 18 and 20. Self-made files (picture, footprint, colouring page, audio) use `"selfMade": true` and `CC0 1.0`.

The scripts in steps 17 to 19 rewrite JSON files without Prettier's layout, so finish with:

```sh
npx prettier --write src/data
```

## 24. Run every check

```sh
npm run check:gates      # gate 1 schema, gate 2 Credits, gate 3 AR scale (and AR asset checks), gate 5 print files
npm run lint             # ESLint and Prettier
npm run typecheck
npx vitest run           # unit tests
npm run build
npm run check:size       # gate 4: the built site under the 700 MB warning and 900 MB limit
```

Each gate on its own:

| Command | What it checks |
|---|---|
| `npm run validate:content` | Gate 1: every content file matches the schema; cross-references (quiz ids, periods, regions, footprints, picture Credits) |
| `npm run check:credits` | Gate 2: every asset file has a Credit, every Credit's files exist, print files are allowed |
| `npm run check:ar-scale` | Gate 3: every AR GLB is within ±5% of `size.lengthM` with feet on y = 0; size, triangle and extension limits; prints the Table-top size |
| `npm run check:size` | Gate 4 (after `npm run build`): published size |
| `npm run check:print` | Gate 5: print files are one watertight solid, 50 to 250 mm |
| `npm run check:audio` | Creature sounds are present, credited and within budget |

All the gate scripts accept `-- --data <dir> --public <dir>` to check another folder.

Some unit tests are tied to the roster. If one fails because it expected 10 Creatures, make it use `creatures.length` instead of a number. If one fails because the new Creature changed what a page shows (for example, which "lived closer in time to us" facts T. rex's page picks), check the new behaviour is right and make the test independent of the roster. Search the Playwright specs in `tests/e2e/` the same way.

## 25. Look at it in the app

```sh
npm run dev
```

Check, on a desktop and with the browser's touch emulation:

- **Browse** (`/browse`): the card with its thumbnail; search and filters find it.
- **Creature page** (`/creatures/allosaurus`): the 3D model loads, frames and spins; Hotspots sit on the right body parts; facts at both Levels; the name audio plays; the "Model by…" line; Honesty labels.
- **Size view**, **Mini quiz** (three questions), **AR button** (on a desktop it offers the QR code handoff).
- **Credits page**: the model and the self-made files.
- **Printables**: the colouring page; behind the Parent gate, the 3D-print download.
- A game that uses the roster, such as Diet Sorting.

## 26. Open the pull request and the HITL issue

Commit the entry, the models, the pictures, the audio, the data files, the content log and the README notes together. The pull request description says which model was used, its licence, and lists the checklist from the issue.

Some checks need real hands and real devices. Open a **HITL** issue for them:

- AR on a real iPhone or iPad (AR Quick Look, on-device USDZ) and an ARCore Android phone (Scene Viewer or WebXR): Life-size and Table-top size, feet on the floor, facing, colours, textures.
- The Creature page on a touch tablet: spin, zoom, Hotspots.
- Listening to the name audio, and replacing it with a family recording if wanted.
- A test print of the STL, if wanted.

## Script reference

Copy-pasteable examples of every script the guide uses. Run them from the repo root.

**Sourcing and models** (in a scratch folder outside the repo; `P` is `scripts/models/blender` as an absolute path):

```sh
npm run models:find -- --q allosaurus --paths ~/dino-work/meta/object-paths.json.gz
npm run models:find -- --uid 6c5142e093a147bdb86e0eeb837b476c
blender -b --factory-startup -P "$P/preview.py" -- model.glb out-prefix --labels
blender -b --factory-startup -P "$P/hero-dpp/normalise.py" -- source.glb master.glb 8.5 --head -y --name Allosaurus
blender -b --factory-startup -P "$P/variant.py" -- master.glb v_full.glb 120000 1024 0 8.5
blender -b --factory-startup -P "$P/hero-dpp/hotspots.py" -- public/models/allosaurus-life.glb probes.json hotspots.json
blender -b --factory-startup -P "$P/print/make_print.py" -- public/models/ar/allosaurus-life-ar.glb public/models/print/allosaurus-life.stl 150 0.6 60000 base 0
npm run print-models          # rebuild every STL in scripts/models/blender/print/make_all.sh
```

**Optimising with gltf-transform:**

```sh
npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --simplify false --texture-compress webp --texture-size 1024   # desktop
npx @gltf-transform/cli optimize in.glb out.glb --compress meshopt --simplify false --texture-compress webp --texture-size 512    # level of detail
npx @gltf-transform/cli optimize in.glb out.glb --compress false --simplify false --texture-compress auto --texture-size 1024 --sparse false   # AR
npx @gltf-transform/cli jpeg in.glb out.glb --quality 85 --formats '*'                         # AR: all textures to JPEG
npx @gltf-transform/cli jpeg in.glb out.glb --quality 85 --formats png --pattern 'Image_*'    # only some textures
npx @gltf-transform/cli inspect out.glb                                                         # size, triangles, extensions, bounds
```

**Content:**

```sh
npm run new:creature -- --id allosaurus --name Allosaurus --short allo --credit pusztaiandras-allosaurus --uid <uid> --author "<author>" --licence "CC BY 4.0"
npm run audio:name -- --id allosaurus [--from recording.wav --author "Name"] [--text "Allo saurus"]
npm run audio:sounds -- --id allosaurus
npm run thumbnails -- --id allosaurus          # leave out --id to re-render every Creature
npm run colouring -- --id allosaurus           # leave out --id to remake every page
npx prettier --write src/data
```

**Checks:**

```sh
npm run validate:content
npm run check:credits
npm run check:ar-scale
npm run check:print
npm run check:audio
npm run check:gates          # all of the content gates above
npm run build && npm run check:size
```

## Dry-run log: Allosaurus

Allosaurus was added on 2026-12-14 by following this guide from step 1 (issue #101). What happened at each step, what was unclear or wrong, and how the guide was fixed:

| Step | What happened | Problem in the guide | Fix |
|---|---|---|---|
| 3. Find | `models:find --q allosaurus` listed 25 CC BY/CC0 models; four are in Objaverse 1.0. Chose PAndras' "Allosaurus" (CC BY 4.0, 2020, 258k triangles), the artist of our Stegosaurus. No skeleton in Objaverse (only a skull and a finger claw), so Life view only. | The first draft had a bare `curl` to the Sketchfab search API and a Python one-liner to look up Objaverse, which was slow to copy and easy to get wrong. Search results also give the licence only as a label ("CC Attribution"), so a simple slug check flagged every result. | Wrote `npm run models:find` (`scripts/models/find-source.ts`), which does the search, the Objaverse lookup and the warnings in one go, and reads the label when there is no slug. |
| 4. Licence | The CC0 "Allosaurus Fragilis" was tagged NoAI, so it was rejected. The chosen model's tags mention _Jurassic Park/World_. | The draft said "never use game or film rips" but not how to tell. | `models:find` now warns about film and game words, and step 4 says a warning means "look by eye" (artists often tag their own sculpts with film names). Recorded the look-by-eye in `scripts/models/README.md`. |
| 5. Look | The model already faced Blender −Y; it has six parts (body in three pieces, eyes and mouth parts) and no rig. | There was no script to *look* at a model before normalising; earlier Creatures used throwaway scripts. | Added `scripts/models/blender/preview.py` (side, front, top pictures and a list of parts). Its first top view was rotated the wrong way and printed numbers as `np.float64(…)`; both fixed. |
| 6. Normalise | `hero-dpp/normalise.py … 8.5 --head -y` worked first time: 8.5 m along z, y from 0 to 2.72. | The draft used `$B -P …` as in `scripts/models/README.md`. In zsh (the macOS default) `$B` is not split into words, so the command failed with "command not found". | Every Blender and gltf-transform command in the guide is now written out in full, and step 1 explains why. |
| 7. Variants | The 258k-triangle source made a 120k desktop file (as for Parasaurolophus), 25k LOD and 60k AR. | The draft gave no budgets table, so the desktop triangle count was a guess. | Added the budgets table. |
| 8. Compress | 1.24 MB desktop, 0.36 MB LOD, 2.78 MB AR with no extensions. The AR file was 7.3 MB before `jpeg`. | The draft did not say how to count triangles from `inspect`. | Step 8 says `renderVertexCount ÷ 3`. |
| 11. Entry | `new:creature` made the entry and two Credits; `validate:content` listed 14 things to fill in. After those, new errors appeared for quiz ids. | Not mentioned that cross-checks only run once the entry matches the schema. | Added a note to step 11. |
| 12. Facts | NHM and WP agreed on everything used; they differ on length (WP 7.5–9 m, NHM 9.7 m) and weight (1.7–2.7 t, 2.7 t), so 8.5 m and 2,000 kg were chosen and both ranges logged. No source gives a height, so 2.7 m was measured on the model. | None. | None. |
| 13. Fields | Nearly tagged it `hero`. | The draft did not say what `hero` does. | The fields table now says `hero` is only for the first ten (Printables uses it). |
| 15. Hotspots | Probes for horns, teeth and claws worked first time from values read off `n-side.png`. | The draft did not say how to turn the picture into z and y values. | Step 15 explains the picture scale. |
| 17–19. Scripts | Name audio (7 KB), thumbnail and colouring page all worked. All three rewrote `credits.json` with every array spread over many lines, which `npm run lint` rejects. | Not mentioned. | Step 23 now ends with `npx prettier --write src/data`. |
| 20. Print | The single-file `make_print.py` command finished in seconds with `non_manifold 0`; `check:print` passed (38 × 150 × 50 mm). | The draft only had `npm run print-models`, which rebuilds all 13 files. | Step 20 gives the one-file command first. |
| 24. Checks | All gates passed. Four unit tests failed: Diet Sorting expected "all 10 Creatures", and three timeline tests expected Stegosaurus among T. rex's top three "closer to us" facts. Allosaurus (155–145 Ma, the same as Stegosaurus) now ties with it and comes first by id. | The draft only mentioned counts. | Step 24 now covers both kinds of roster-tied test. The tests now use `creatures.length` and `timeGaps`, or look from the Stegosaurus page. The Playwright spec `tests/e2e/park-same-time.spec.ts` has the same Stegosaurus headline and needs the same change. |
| 25. App | The dev server's port was shared, so the built site (`npm run build`) was opened on a random port by a throwaway Playwright script instead. Browse showed "Showing all 11 Creatures" with the Allosaurus card first; the Creature page loaded and framed the model, with the Horns, Teeth and Claws Hotspots in place, "Model by PAndras (PusztaiAndras)", the facts, Honesty labels and neighbours (Brachiosaurus, Diplodocus, Stegosaurus); the Mini quiz and the Credits page worked; no console errors. | The draft gave Browse as `#/creatures`; it is `#/browse`. | Fixed in step 25. |
| 26. Devices | No real devices. | None. | A HITL issue covers AR on iPhone and Android and touch on a tablet. |

Not done in the dry run: Creature sounds (`npm run audio:sounds`, built in parallel), paint regions, Fact or Fib? statements and a skeleton for the dig games. All are optional.
