# Model pipeline

How the sourced models in `public/models/` were made (PRD §10.3). Run every step from a scratch folder outside the repo, keep downloads in their own empty folders, and copy only the finished files in. Every model needs a Credit in `src/data/credits.json` that lists all of its files.

A step-by-step guide for adding a new Creature, using these scripts, is in [docs/adding-a-creature.md](../../docs/adding-a-creature.md). `blender/preview.py` renders side, front and top check pictures of any GLB.

Tools: Blender 5.3 (`B="blender -b --factory-startup"`) and `@gltf-transform/cli` 4.5 (`GT="npx @gltf-transform/cli"`). Draco and KTX2 are never used, because both need decoders from a CDN (ADR 0004).

## T. rex

Sources (both CC BY 4.0, licences checked against the Sketchfab API on 2026-12-14):

- Life: Joel Anderson, "Tyrannosaur Fight", Sketchfab uid `1744f760164241fca5c906555433883a`
- Fossil: Rigsters, "Tyrannosaurus Rex skeleton", Sketchfab uid `77e21c4e5d65468bbe11780ae0557b95`

Sketchfab only allows downloads when logged in, so the unchanged originals came from the Objaverse 1.0 mirror on Hugging Face (`allenai/objaverse`). Look up each uid in `object-paths.json.gz` and download `https://huggingface.co/datasets/allenai/objaverse/resolve/main/<path>`.

```sh
# 1. Normalise: metres, length 12.3 m along +Z (head forward), feet on y = 0, origin at ground centre.
#    Life mode keeps one of the four tyrannosaurs (by material name) and straightens its tail.
$B -P normalise.py -- life-source.glb   life_master.glb   life   12.3
$B -P normalise.py -- fossil-source.glb fossil_master.glb fossil 12.3

# 2. Align the skeleton to the Life model (midline, mirror, tail bend) so they can crossfade.
$B -P align.py -- life_master.glb fossil_master.glb life_al.glb fossil_al.glb

# 3. Turn the skeleton's head back in line with the body.
$B -P fixhead.py -- fossil_al.glb fossil_al2.glb

# 4. Variants: <in> <out> <target triangles> <max texture px> <min part vertices (0 = keep all)>
$B -P variant.py -- life_al.glb    v_life_full.glb   1000000  1024 0
$B -P variant.py -- life_al.glb    v_life_lod.glb    25000    512  0
$B -P variant.py -- life_al.glb    v_life_ar.glb     60000    1024 0
$B -P variant.py -- fossil_al2.glb v_fossil_full.glb 10000000 1024 60
$B -P variant.py -- fossil_al2.glb v_fossil_lod.glb  40000    512  60
$B -P variant.py -- fossil_al2.glb v_fossil_ar.glb   80000    1024 60

# 5. Compress. Viewer and LOD files: Meshopt + quantisation + WebP. AR files: no extensions at all (§8.10.5).
$GT optimize v_life_full.glb   t-rex-life.glb       --compress meshopt --simplify false --texture-compress webp --texture-size 1024
$GT optimize v_fossil_full.glb t-rex-fossil.glb     --compress meshopt --simplify false --texture-compress webp --texture-size 1024
$GT optimize v_life_lod.glb    t-rex-life-lod.glb   --compress meshopt --simplify false --texture-compress webp --texture-size 512
$GT optimize v_fossil_lod.glb  t-rex-fossil-lod.glb --compress meshopt --simplify false --texture-compress webp --texture-size 512
$GT optimize v_life_ar.glb     t-rex-life-ar.glb    --compress false --simplify false --texture-compress auto --texture-size 1024 --sparse false
$GT optimize v_fossil_ar.glb   t-rex-fossil-ar.glb  --compress false --simplify false --texture-compress auto --texture-size 1024 --sparse false

# 6. Hotspot positions on the finished models (prints and writes JSON in glTF coordinates).
$B -P hotspots.py -- public/models/t-rex-life.glb public/models/t-rex-fossil.glb hotspots.json
```

Then copy the six files into `public/models/` (AR files into `public/models/ar/`), update the Creature entry and its Credits, and run:

```sh
npm run check:gates   # schema, Credits, AR scale (±5% of size.lengthM)
npm run thumbnails    # re-render the card thumbnail
```

`normalise.py`, `align.py`, `fixhead.py` and `hotspots.py` contain T. rex-specific numbers (material names, tail and head angles, body-part regions). Treat them as a worked example for the next Creature, not a general tool.

| File | Size | Triangles |
|---|---|---|
| `t-rex-life.glb` | 0.93 MB | 90k |
| `t-rex-life-lod.glb` | 0.30 MB | 25k |
| `ar/t-rex-life-ar.glb` | 3.0 MB | 60k |
| `t-rex-fossil.glb` | 2.1 MB | 250k |
| `t-rex-fossil-lod.glb` | 0.53 MB | 40k |
| `ar/t-rex-fossil-ar.glb` | 3.7 MB | 80k |

## Brachiosaurus, Spinosaurus and Ankylosaurus

These three have Life models only: no openly licensed (CC BY / CC0) full skeleton of any of them is in Objaverse 1.0, so there are no Fossil views and `models.aligned` is not set.

Sources (all CC BY 4.0, licences checked against the Sketchfab API on 2026-12-14; originals from the Objaverse 1.0 mirror as for T. rex):

- Brachiosaurus Life: savounited, "Brachiosaurus", Sketchfab uid `d6bd40b04c7f44cca12c177b9430347c` (rigged; baked in its rest pose)
- Spinosaurus Life: FreddyFoxFreddy, "Spinosaurus", Sketchfab uid `4f2332ee93874d59a55fb60ed2873ec2` (a post-2020 reconstruction: short hind legs, paddle tail; swimming pose)
- Ankylosaurus Life: InaLaAtzu, "Ankylosaurus", Sketchfab uid `163daf7cc0664671b017ea874766e809`

The general scripts live in `blender/creature/`: `normalise_life.py` (bakes any rig pose, turns the head to +Z, optional tail straightening, scales to the length, feet on y = 0, opaque materials, optional removal of specular maps so no material extensions are exported) and `hotspots_life.py` (picks hotspot points by region). `variant.py` now takes the Creature length (default 12.3 m for T. rex) and an optional image format.

```sh
N=blender/creature/normalise_life.py; H=blender/creature/hotspots_life.py; V=blender/variant.py

# 1. Normalise.
$B -P $N -- brachio-source.glb brachio_master.glb 22 --drop-objects Icosphere --head-mats eyeball,teeth --name Brachiosaurus
$B -P $N -- spino-source.glb   spino_master.glb   14 --head-mats eye1 --straighten-tail --name Spinosaurus
$B -P $N -- ankylo-source.glb  ankylo_master.glb  8  --yaw-deg 180 --strip-specular --name Ankylosaurus

# 2. Variants: <in> <out> <target triangles> <max texture px> <min part vertices> <lengthM> [JPEG]
#    (full: 1000000 = keep all, except Spinosaurus at 150000; LOD 25000 at 512 px; AR 60000 at 1024 px)
$B -P $V -- brachio_master.glb v_brachiosaurus_full.glb 1000000 1024 0 22
$B -P $V -- brachio_master.glb v_brachiosaurus_lod.glb  25000   512  0 22
$B -P $V -- brachio_master.glb v_brachiosaurus_ar.glb   60000   1024 0 22
$B -P $V -- spino_master.glb   v_spinosaurus_full.glb   150000  1024 0 14
$B -P $V -- spino_master.glb   v_spinosaurus_lod.glb    25000   512  0 14
$B -P $V -- spino_master.glb   v_spinosaurus_ar.glb     60000   1024 0 14
$B -P $V -- ankylo_master.glb  v_ankylosaurus_full.glb  1000000 1024 0 8
$B -P $V -- ankylo_master.glb  v_ankylosaurus_lod.glb   25000   512  0 8
$B -P $V -- ankylo_master.glb  v_ankylosaurus_ar.glb    60000   1024 0 8 JPEG   # PNG normal/roughness maps were 8.6 MB

# 3. Compress exactly as for T. rex (per <slug>):
$GT optimize v_<slug>_full.glb <slug>-life.glb     --compress meshopt --simplify false --texture-compress webp --texture-size 1024
$GT optimize v_<slug>_lod.glb  <slug>-life-lod.glb --compress meshopt --simplify false --texture-compress webp --texture-size 512
$GT optimize v_<slug>_ar.glb   <slug>-life-ar.glb  --compress false --simplify false --texture-compress auto --texture-size 1024 --sparse false

# 4. Hotspots (id:mode:zmin:zmax[:ymin:ymax], glTF coordinates).
$B -P $H -- public/models/brachiosaurus-life.glb hs.json head:front:9:12 neck:side:6:7 front-legs:side:1:2.5:2.5:3.5
$B -P $H -- public/models/spinosaurus-life.glb   hs.json snout:front:5:8 sail:top:-1:1 tail:side:-5:-4.5 legs:side:-1.5:-0.5:0.8:1.6
$B -P $H -- public/models/ankylosaurus-life.glb  hs.json head:side:3.2:3.5 armour:top:0:0.5 legs:side:1.5:2:0.6:1 tail-club:back:-5:-3
```

| File | Size | Triangles |
|---|---|---|
| `brachiosaurus-life.glb` | 0.53 MB | 67k |
| `brachiosaurus-life-lod.glb` | 0.21 MB | 25k |
| `ar/brachiosaurus-life-ar.glb` | 1.6 MB | 60k |
| `spinosaurus-life.glb` | 2.0 MB | 150k |
| `spinosaurus-life-lod.glb` | 0.42 MB | 25k |
| `ar/spinosaurus-life-ar.glb` | 2.6 MB | 60k |
| `ankylosaurus-life.glb` | 1.3 MB | 100k |
| `ankylosaurus-life-lod.glb` | 0.46 MB | 25k |
| `ar/ankylosaurus-life-ar.glb` | 2.9 MB | 60k |

## Hero set: Triceratops, Stegosaurus, Velociraptor

Sources (licences checked against the Sketchfab API on 2026-12-14; originals from the Objaverse 1.0 mirror as for T. rex):

- Triceratops Life: wojciechmiedziocha, "Triceratops dinosaur", uid `87527079bad44917ab1b98a456b46c7e`, CC BY 4.0
- Triceratops Fossil: **removed on 2026-12-14 (#109).** It was Zacxophone's "Animated triceratops skeleton" (a rig of the Smithsonian's CC0 scan, uid `06cb55f941d94dc8b95ac46f92d89e7c`, CC0), but its page is tagged NoAI, which we respect (PRD §10.2 rule 4). Replacements checked and rejected: the Smithsonian's own scan ("Triceratops Horridus Marsh", uid `e9c507f179ed4455aac3b208c9e6c973`, CC0) lies on its side as found, with only one side's limbs, so it can't be stood up without re-rigging; ARS 3D Heritage's "Triceratops Horridus" (uid `178e061463754af3b521933e59c498bb`) is only the skull and frill; torres.chao123's "Animated_triceratops_skeleton" is a re-upload of the NoAI-tagged rig; the "Triceratops Fossil" uploads by brianmd74 and rivosatria are LEGO builds.
- Stegosaurus Life: PAndras (PusztaiAndras), "Stegosaurus", uid `b2545ed6031e49939b823b1c8435989e`, CC BY 4.0
- Velociraptor Life: SkinnyDoesModels, "Blender | Low poly Velociraptor rigged", uid `e27289bd92ee4b9089c14f5a0b0e8171`, CC BY 4.0. Its feather picture was not made by the author, so `velociraptor_feathers.py` replaces it with a self-made one.

Rejected: no feathered _Velociraptor_ in Objaverse 1.0 under CC BY/CC0 (the feathered ones on Sketchfab are newer); no complete, licensed Stegosaurus or Velociraptor skeleton (the "Simple Stegosaurus Skeleton" is a toy-like kit with floating legs). Triceratops has no Fossil view (see above).

`hero/normalise.py` is a general version of `normalise.py` (no T. rex numbers); `variant.py` now takes the length as an optional sixth argument (default 12.3, so the T. rex commands are unchanged).

```sh
H=scripts/models/blender/hero
# 1. Normalise (all three sources already face Blender -Y = glTF +Z, so no --yaw is needed).
$B -P $H/normalise.py -- tri-life-src.glb   tri_life_master.glb   9.0 --opaque
$B -P $H/normalise.py -- steg-life-src.glb  steg_life_master.glb  9.0 --opaque
$B -P $H/normalise.py -- velo-src.glb       velo_base.glb         1.8 --opaque --mask feather-4 --keep-alpha CoverEye --keep-alpha RaptorNoAOTranslucent

# 2. Velociraptor feather coat: <in> <out> <number of feather cards>
$B -P $H/velociraptor_feathers.py -- velo_base.glb velo_feath.glb     6000
$B -P $H/velociraptor_feathers.py -- velo_base.glb velo_feath_lod.glb 2000

# 3. Variants: <in> <out> <target triangles> <max texture px> <min part vertices> <lengthM>
$B -P variant.py -- tri_life_master.glb   v_tri_life_full.glb   1000000 1024 0  9.0   # also _lod (25000 512) and _ar (60000 1024)
$B -P variant.py -- steg_life_master.glb  v_steg_life_full.glb  1000000 1024 0  9.0   # also _lod (25000 512) and _ar (60000 1024)
$B -P variant.py -- velo_feath.glb        v_velo_life_full.glb  1000000 1024 0  1.8   # _ar from the same file
$B -P variant.py -- velo_feath_lod.glb    v_velo_life_lod.glb   1000000 512  0  1.8   # no decimation: it would break the feather cards

# 4. Compress exactly as for T. rex, then turn the AR files' PNG textures into JPEG (keeps no-extension AR files small).
#    Textures with alpha (the feathers, the raptor's eye/skin) stay PNG.
$GT jpeg <name>-ar.glb <name>-ar.glb --formats png --quality 85                      # Triceratops, Stegosaurus
$GT jpeg velociraptor-life-ar.glb velociraptor-life-ar.glb --formats png --pattern 'Image_*' --quality 85

# 5. Hotspots: id:mode:zmin:zmax:ymin:ymax, mode = side | top | front | back (glTF coordinates)
$B -P $H/hotspots.py -- public/models/triceratops-life.glb hs.json horns:front:2:5:2.2:4 frill:top:1.5:3.5:2:5 beak:front:2:5:0:2.2 legs:side:-2.5:-1:0.5:2
$B -P $H/hotspots.py -- public/models/stegosaurus-life.glb hs.json plates:top:-2:2:0:5 tail-spikes:back:-5:0:0:5 head:front:0:5:0:5
$B -P $H/hotspots.py -- public/models/velociraptor-life.glb hs.json teeth:front:0:1:0.3:0.6 arm-feathers:side:0.1:0.6:0.2:0.5 sickle-claw:front:-0.3:0.4:0:0.06 tail:side:-0.5:-0.4:0:1
```

| File | Size | Triangles |
|---|---|---|
| `triceratops-life.glb` | 0.47 MB | 12.6k |
| `triceratops-life-lod.glb` | 0.20 MB | 12.6k (source is already light) |
| `ar/triceratops-life-ar.glb` | 1.1 MB | 12.6k |
| `stegosaurus-life.glb` | 0.50 MB | 50k |
| `stegosaurus-life-lod.glb` | 0.26 MB | 25k |
| `ar/stegosaurus-life-ar.glb` | 1.7 MB | 50k |
| `velociraptor-life.glb` | 1.1 MB | 33k (21k body + 6,000 feather cards) |
| `velociraptor-life-lod.glb` | 0.46 MB | 25k (21k body + 2,000 feather cards) |
| `ar/velociraptor-life-ar.glb` | 3.9 MB | 33k |

## Diplodocus, Pteranodon and Parasaurolophus: shared scripts

`blender/hero-dpp/` holds general scripts for single-animal Life models, used by the Creatures below (the T. rex scripts above are unchanged; `variant.py` now takes an optional sixth argument, the length in metres, defaulting to 12.3):

- `normalise.py <src> <out> <lengthM> [--keep REGEX] [--action NAME --frame N] [--head auto|±x|±y] [--roll DEG]`: bakes an animation pose (for rigged models) and world transforms into one mesh, turns the head to +Z, scales to `lengthM`, puts the lowest point on y = 0 and the origin at ground centre, makes materials opaque and resets specular/IOR so no material extensions are written.
- `lower_neck.py <in> <out> <pivotY> <pivotZ> <degrees> [r0 r1]`: turns a raised neck forward and down about a pivot at its base, easing in, then re-fits the length.
- `subdivide.py <in> <out> [levels]`: one level of Catmull-Clark smoothing for low-poly sculpts.
- `bake_colours.py <in> <out> <target tris> <texture px>`: for vertex-painted sculpts with no textures. Decimates, unwraps, and bakes the vertex colours (base colour) and high-poly detail (normal map) into textures, so AR viewers show the same colours.
- `hotspots.py <model> <probes.json> <out.json>`: hotspot positions in glTF coordinates from simple probes (outermost side point, top of a slice, highest point). The probes used are in each section below.

AR files are additionally re-encoded with `$GT jpeg <in> <out> --quality 85 --formats '*'` (all textures JPEG) to stay well under 5 MB.

## Diplodocus

Source (CC BY 4.0, licence checked against the Sketchfab API on 2026-12-14):

- Life: AlejandroRG25, "diplodocus_low", Sketchfab uid `d18c4bf162244ad9b0f134a20bf40cbf`

No CC BY Diplodocus skeleton exists in Objaverse 1.0 (the NHM "Dippy skull" is CC BY-NC-SA; jiaxin1's "Diplodocus" is two skeletons lying in a dig), so there is no Fossil view. Other Life candidates were worse (gutaro's "Diplodocus carnegii" is short-tailed and Brachiosaurus-like; badanon1's is a blocky toy). PusztaiAndras's "Brontosaurus" (uid `d6f0c59430c346c6adcfb07fb5424756`, CC BY 4.0) is a more detailed sculpt of a close relative, if a stand-in is ever preferred.

```sh
$B -P hero-dpp/normalise.py  -- diplodocus-source.glb diplo_n.glb 26 --name Diplodocus
$B -P hero-dpp/lower_neck.py -- diplo_n.glb diplo_neck.glb -5.0 4.5 30 0.5 6   # neck towards level (NHM)
$B -P hero-dpp/subdivide.py  -- diplo_neck.glb diplo_master.glb
$B -P variant.py -- diplo_master.glb v_diplo_full.glb 1000000 1024 0 26
$B -P variant.py -- diplo_master.glb v_diplo_lod.glb  12000   512  0 26
$B -P variant.py -- diplo_master.glb v_diplo_ar.glb   60000   1024 0 26
$GT optimize v_diplo_full.glb diplodocus-life.glb     --compress meshopt --simplify false --texture-compress webp --texture-size 1024
$GT optimize v_diplo_lod.glb  diplodocus-life-lod.glb --compress meshopt --simplify false --texture-compress webp --texture-size 512
$GT optimize v_diplo_ar.glb   ar_tmp.glb              --compress false --simplify false --texture-compress auto --texture-size 1024 --sparse false
$GT jpeg ar_tmp.glb diplodocus-life-ar.glb --quality 85 --formats '*'
# probes: {"teeth":{"front":[5.55],"tol":0.15},"neck":{"side":[8,5.0]},"legs":{"side":[1.5,2.0],"tol":0.3},"tail":{"top":[-8]}}
$B -P hero-dpp/hotspots.py -- public/models/diplodocus-life.glb diplo_probes.json diplo_hotspots.json
```

| File | Size | Triangles |
|---|---|---|
| `diplodocus-life.glb` | 0.47 MB | 51k |
| `diplodocus-life-lod.glb` | 0.14 MB | 12k |
| `ar/diplodocus-life-ar.glb` | 1.5 MB | 51k |

## Pteranodon

Source (CC BY 4.0, licence checked against the Sketchfab API on 2026-12-14):

- Life: dudeperfecto8o, "Flying Pterodactyl", Sketchfab uid `eafb9659e4d849db87d0f7e619f4d9b3` (uploaded 2020-12-24)

The same rigged model (identical geometry, textures and three animations) was later re-uploaded by others, most visibly as oscar.lopez.riviello's "Pteranodon (Animated)" (uid `7d7683df41d1405283f160e81a5dff1b`, 2021). The earliest upload is credited; its original maker could not be confirmed. See the provenance decision under "Licence re-check" below. Rag02's "Pteranodon Skeleton" has been removed from Sketchfab, so its licence cannot be re-checked, and the only other skeleton is a fossil slab; there is no Fossil view.

Length choice: AR scale (`scripts/lib/ar-scale.ts`) measures the bounding box along +Z. The model is posed gliding (first frame of its `flying` animation), so +Z runs from the beak tip to the trailing toes and the wings lie across X. `size.lengthM` = 2.6 m, Wikipedia's body length for USNM 50130, which makes the wingspan about 7.0 m (males 5.6–7.6 m). It is banked 12° so the far wing shows in the three-quarter thumbnail; the lowest wing tip sits on y = 0.

```sh
$B -P hero-dpp/normalise.py -- pteranodon-source.glb ptero_master.glb 2.6 --keep Object_133 --action flying --frame 0 --head -y --roll 12 --name Pteranodon
$B -P variant.py -- ptero_master.glb v_ptero_full.glb 1000000 1024 0 2.6
$B -P variant.py -- ptero_master.glb v_ptero_lod.glb  25000   512  0 2.6
$B -P variant.py -- ptero_master.glb v_ptero_ar.glb   60000   1024 0 2.6
# then the same three $GT optimize commands and $GT jpeg as for Diplodocus, with pteranodon-life*.glb names
# probes: {"crest":{"topx":[0.0],"tol":0.15},"beak":{"top":[1.0]},"wings":{"topx":[2.5]},"feet":{"side":[-1.2,0.55],"tol":0.08}}
$B -P hero-dpp/hotspots.py -- public/models/pteranodon-life.glb ptero_probes.json ptero_hotspots.json
```

| File | Size | Triangles |
|---|---|---|
| `pteranodon-life.glb` | 0.40 MB | 13.5k |
| `pteranodon-life-lod.glb` | 0.17 MB | 13.5k |
| `ar/pteranodon-life-ar.glb` | 0.95 MB | 13.5k |

## Parasaurolophus

Source (CC BY 4.0, licence checked against the Sketchfab API on 2026-12-14):

- Life: HEPL3D (student Dalila Zararsiz), "2284_Zararsiz_Dalila_Surface_Parasaurolophus", Sketchfab uid `b46fc580313d4f19b402ff81a2eb823a`

A 3-million-triangle sculpt in 24 parts, painted with vertex colours and no textures. No CC BY skeleton exists in Objaverse 1.0, so there is no Fossil view.

```sh
$B -P hero-dpp/normalise.py    -- parasaurolophus-source.glb para_n.glb 9.5 --name Parasaurolophus
$B -P hero-dpp/bake_colours.py -- para_n.glb para_master.glb 150000 2048
$B -P variant.py -- para_master.glb v_para_full.glb 120000 1024 0 9.5
$B -P variant.py -- para_master.glb v_para_lod.glb  25000  512  0 9.5
$B -P variant.py -- para_master.glb v_para_ar.glb   60000  1024 0 9.5
# then the same three $GT optimize commands and $GT jpeg as for Diplodocus, with parasaurolophus-life*.glb names
# probes: {"crest":{"highest":[]},"beak":{"front":[4.4],"tol":0.15},"arms":{"side":[2.7,2.4],"tol":0.2},"legs":{"side":[0.9,1.6],"tol":0.25},"tail":{"top":[-2.5]}}
$B -P hero-dpp/hotspots.py -- public/models/parasaurolophus-life.glb para_probes.json para_hotspots.json
```

| File | Size | Triangles |
|---|---|---|
| `parasaurolophus-life.glb` | 1.7 MB | 120k |
| `parasaurolophus-life-lod.glb` | 0.49 MB | 25k |
| `ar/parasaurolophus-life-ar.glb` | 3.9 MB | 60k |

## Allosaurus (add-a-Creature dry run, #101)

Made by following [docs/adding-a-creature.md](../../docs/adding-a-creature.md) step by step; it needed no Allosaurus-specific script.

Source (CC BY 4.0, licence checked with `npm run models:find -- --uid 6c5142e093a147bdb86e0eeb837b476c` against the Sketchfab API on 2026-12-14; original from the Objaverse 1.0 mirror):

- Life: PAndras (PusztaiAndras), "Allosaurus", Sketchfab uid `6c5142e093a147bdb86e0eeb837b476c` (2020; the same artist as the Stegosaurus). Its tags mention _Jurassic Park_ and _Jurassic World_, so it was looked at by eye: it is the artist's own Blender sculpt in the same style as their Stegosaurus, not a rip.

Rejected: nebulousflynn's "Allosaurus Fragilis" (CC0, but tagged NoAI); no CC BY/CC0 Allosaurus skeleton is in Objaverse 1.0 (only "Allosaurus skull and jaw" and a single finger claw), so there is no Fossil view.

```sh
P=scripts/models/blender
$B -P $P/preview.py -- allosaurus-source.glb src --labels             # head already along Blender -Y
$B -P $P/hero-dpp/normalise.py -- allosaurus-source.glb allo_master.glb 8.5 --head -y --name Allosaurus
$B -P $P/preview.py -- allo_master.glb n                               # check: 8.5 m long, feet on y = 0
$B -P $P/variant.py -- allo_master.glb v_allo_full.glb 120000 1024 0 8.5
$B -P $P/variant.py -- allo_master.glb v_allo_lod.glb  25000  512  0 8.5
$B -P $P/variant.py -- allo_master.glb v_allo_ar.glb   60000  1024 0 8.5
$GT optimize v_allo_full.glb allosaurus-life.glb     --compress meshopt --simplify false --texture-compress webp --texture-size 1024
$GT optimize v_allo_lod.glb  allosaurus-life-lod.glb --compress meshopt --simplify false --texture-compress webp --texture-size 512
$GT optimize v_allo_ar.glb   ar_tmp.glb              --compress false --simplify false --texture-compress auto --texture-size 1024 --sparse false
$GT jpeg ar_tmp.glb allosaurus-life-ar.glb --quality 85 --formats '*'
# probes: {"horns":{"top":[3.55],"tol":0.08},"teeth":{"front":[2.0],"tol":0.15},"claws":{"side":[2.2,1.25],"tol":0.2}}
$B -P $P/hero-dpp/hotspots.py -- public/models/allosaurus-life.glb allo_probes.json allo_hotspots.json
```

| File | Size | Triangles |
|---|---|---|
| `allosaurus-life.glb` | 1.2 MB | 120k |
| `allosaurus-life-lod.glb` | 0.36 MB | 25k |
| `ar/allosaurus-life-ar.glb` | 2.8 MB | 60k |

## Batch D: Styracosaurus, Euoplocephalus, Brontosaurus, Amargasaurus and Minmi

Made by following [docs/adding-a-creature.md](../../docs/adding-a-creature.md). Sources (all CC BY 4.0; licences and tags checked with `npm run models:find -- --uid <uid>` against the Sketchfab API on 2026-12-14, no NoAI tags and no game or film warnings; originals from the Objaverse 1.0 mirror):

- Styracosaurus: DinoReplicas, "FREE DOWNLOAD DINOSAUR - Styracosaurus", uid `2d743e3b0cc84d15a7dc72bb1740b6e8` (a 65k-triangle Blender basemesh sculpt by a dinosaur-replica maker, not a scan; no colours, plus a logo card)
- Euoplocephalus: budiastuti1271, "Euoplocephalus", uid `797f66f8ee074e779fbdd47f44fb0699` (72k triangles, no colours or UVs; tail curled up and to one side)
- Brontosaurus: PAndras (PusztaiAndras), "Brontosaurus", uid `d6f0c59430c346c6adcfb07fb5424756` (the artist of our Stegosaurus and Allosaurus; a scene with a backdrop, grass, trees and three copies of the animal)
- Amargasaurus: budiastuti1271, "Amargasaurus", uid `dba52ce4ee9240fb9e939bd40d53ec40` (216k triangles in two body halves plus separate spines; no colours)
- Minmi: budiastuti1271, "Minmi", uid `418905db50be4fecbd21a1807bb91800` (147k triangles, no colours)

Rejected: spamlab's "Protoceratops" (uid `32d5900dd3044c2abfd94ac7c5989664`) is a laser scan of a skull replica, not a Life model, and no other CC BY/CC0 Protoceratops is in Objaverse 1.0 except sekiri's "Fighting Dinosaurs" photogrammetry of a museum display, so Protoceratops was dropped for the backup Minmi. dale711's "Camarasaurus" (uid `03eaa25bc94c489b90a03a7dc7a946a8`) is a scan of one hip bone block. budiastuti1271's "Tuojiangosaurus" (uid `478ce65ba1a0432f9d33dcfb9df338d0`) is crude, with loose stick spikes; their "Polacanthus" (uid `1f29e540b97046699596392e19d160ea`) is the Minmi body with floating stick spikes. The pfalkingham1/openmvs "Styracosaurus" photogrammetry sets are scans of a toy figure and were not used.

None of these Creatures has a Fossil view: no CC BY/CC0 skeleton of any of them is in Objaverse 1.0.

Batch D scripts, in `blender/batch-d/`:

- `paint.py <in.glb> <out.glb> <scheme.json>`: paints a self-made colour scheme as vertex colours onto an untextured, normalised sculpt (countershaded back, flanks and belly from the normals, soft noise mottling, optional cross-bands and boxed regions such as horns, beak and eyes, loose parts such as spines, and an optional weld of split halves). `hero-dpp/bake_colours.py` then bakes it into a base-colour texture and a normal map. The schemes are `scheme-*.json` next to it.
- `straighten_tail.py <in.glb> <out.glb> <startZ> <lengthM> [--radius R] [--smooth N] [--rigid-from S]`: walks a curled tail's centre line back from `startZ` and lays it out straight, keeping each vertex's offset from the line (the club moves as one rigid piece past `--rigid-from`), then re-fits the length.

```sh
P=scripts/models/blender
# Styracosaurus (drop the logo card), Euoplocephalus, Amargasaurus, Minmi: all already face Blender -Y.
$B -P $P/hero-dpp/normalise.py -- styracosaurus-source.glb  styr_n.glb   5.5 --keep 'Object_3$' --head -y --name Styracosaurus
$B -P $P/hero-dpp/normalise.py -- euoplocephalus-source.glb euo_n.glb    5.5 --head -y --name Euoplocephalus
$B -P $P/batch-d/straighten_tail.py -- euo_n.glb euo_t.glb -1.2 5.5 --radius 0.55 --smooth 5 --rigid-from 2.6
$B -P $P/hero-dpp/normalise.py -- amargasaurus-source.glb   amarga_n.glb 10  --head -y --name Amargasaurus
$B -P $P/hero-dpp/normalise.py -- minmi-source.glb          minmi_n.glb  3   --head -y --name Minmi
# Brontosaurus: keep only Object_11, the one closed copy of the animal (Object_10 has holes, which made a hollow print file).
$B -P $P/hero-dpp/normalise.py -- brontosaurus-source.glb   bronto_master.glb 22 --keep 'Object_11$' --head -y --name Brontosaurus

# Paint and bake (the four untextured sculpts): <in> <out> <target tris> <texture px>
$B -P $P/batch-d/paint.py -- styr_n.glb   styr_p.glb   $P/batch-d/scheme-styr.json
$B -P $P/hero-dpp/bake_colours.py -- styr_p.glb styr_master.glb 64000 2048
$B -P $P/batch-d/paint.py -- euo_t.glb    euo_p.glb    $P/batch-d/scheme-euo.json
$B -P $P/hero-dpp/bake_colours.py -- euo_p.glb euo_master.glb 71000 2048
$B -P $P/batch-d/paint.py -- amarga_n.glb amarga_p.glb $P/batch-d/scheme-amarga.json   # welds the two halves
$B -P $P/hero-dpp/bake_colours.py -- amarga_p.glb amarga_master.glb 100000 2048
$B -P $P/batch-d/paint.py -- minmi_n.glb  minmi_p.glb  $P/batch-d/scheme-minmi.json
$B -P $P/hero-dpp/bake_colours.py -- minmi_p.glb minmi_master.glb 100000 2048

# Variants (<slug> <lengthM> <desktop tris>): styr 5.5 1000000, euo 5.5 1000000, bronto 22 100000, amarga 10 100000, minmi 3 100000
$B -P $P/variant.py -- <slug>_master.glb v_<slug>_full.glb <desktop tris> 1024 0 <lengthM>
$B -P $P/variant.py -- <slug>_master.glb v_<slug>_lod.glb  25000 512  0 <lengthM>
$B -P $P/variant.py -- <slug>_master.glb v_<slug>_ar.glb   60000 1024 0 <lengthM>
$GT optimize v_<slug>_full.glb <id>-life.glb     --compress meshopt --simplify false --texture-compress webp --texture-size 1024
$GT optimize v_<slug>_lod.glb  <id>-life-lod.glb --compress meshopt --simplify false --texture-compress webp --texture-size 512
$GT optimize v_<slug>_ar.glb   ar_tmp.glb        --compress false --simplify false --texture-compress auto --texture-size 1024 --sparse false
$GT jpeg ar_tmp.glb <id>-life-ar.glb --quality 85 --formats '*'

# Hotspots ($B -P $P/hero-dpp/hotspots.py -- public/models/<id>-life.glb probes.json out.json), probes:
# styracosaurus: {"nose-horn":{"front":[1.5],"tol":0.08},"frill-spikes":{"highest":[]},"beak":{"front":[0.72],"tol":0.08},"brow":{"side":[1.78,1.5],"tol":0.05},"teeth":{"side":[1.72,0.95],"tol":0.06},"legs":{"side":[0.75,0.6],"tol":0.15},"feet":{"side":[-0.3,0.06],"tol":0.15},"tail":{"top":[-1.8]}}
# euoplocephalus: {"head-armour":{"top":[2.45],"tol":0.08},"eyelids":{"side":[2.42,0.95],"tol":0.06},"beak":{"front":[0.72],"tol":0.08},"neck-rings":{"top":[1.85],"tol":0.08},"osteoderms":{"side":[0.6,1.25],"tol":0.12},"feet":{"side":[1.65,0.06],"tol":0.15},"tail-handle":{"top":[-1.6]},"tail-club":{"top":[-2.6],"tol":0.12}}
# brontosaurus: {"head":{"front":[9.8],"tol":0.3},"neck":{"side":[7.3,8.6],"tol":0.3},"back":{"top":[2.0],"tol":0.2},"thumb-claw":{"side":[2.3,0.25],"tol":0.2},"legs":{"side":[0.2,2.2],"tol":0.4},"tail":{"top":[-5.5],"tol":0.2},"tail-whip":{"top":[-10.3],"tol":0.2}}
# amargasaurus: {"neck-spines":{"highest":[]},"head":{"front":[3.8],"tol":0.15},"neck":{"side":[2.3,3.0],"tol":0.15},"hip-spines":{"top":[-1.2],"tol":0.15},"legs":{"side":[0.7,1.2],"tol":0.15},"feet":{"side":[-1.5,0.08],"tol":0.15},"tail":{"top":[-3.5],"tol":0.15}}
# minmi: {"head":{"top":[1.3],"tol":0.05},"beak":{"front":[0.3],"tol":0.05},"back-armour":{"highest":[]},"paravertebrae":{"side":[-0.3,0.95],"tol":0.08},"belly-armour":{"side":[0.05,0.45],"tol":0.08},"legs":{"side":[-0.3,0.3],"tol":0.08},"tail":{"top":[-1.0]}}
```

| File | Size | Triangles |
|---|---|---|
| `styracosaurus-life.glb` | 0.51 MB | 64k |
| `styracosaurus-life-lod.glb` | 0.25 MB | 25k |
| `ar/styracosaurus-life-ar.glb` | 1.8 MB | 60k |
| `euoplocephalus-life.glb` | 0.65 MB | 71k |
| `euoplocephalus-life-lod.glb` | 0.31 MB | 25k |
| `ar/euoplocephalus-life-ar.glb` | 2.0 MB | 60k |
| `brontosaurus-life.glb` | 0.80 MB | 100k |
| `brontosaurus-life-lod.glb` | 0.26 MB | 25k |
| `ar/brontosaurus-life-ar.glb` | 2.0 MB | 60k |
| `amargasaurus-life.glb` | 0.90 MB | 100k |
| `amargasaurus-life-lod.glb` | 0.39 MB | 25k |
| `ar/amargasaurus-life-ar.glb` | 2.5 MB | 60k |
| `minmi-life.glb` | 0.70 MB | 100k |
| `minmi-life-lod.glb` | 0.26 MB | 25k |
| `ar/minmi-life-ar.glb` | 1.8 MB | 60k |

## Iguanodon, Pachycephalosaurus, Maiasaura, Psittacosaurus and Regaliceratops (batch C)

Made by following [docs/adding-a-creature.md](../../docs/adding-a-creature.md). Licences and tags checked with `npm run models:find -- --uid <uid> --paths object-paths.json.gz` against the Sketchfab API on 2026-12-14 (all CC BY 4.0, no NoAI tags, no game or film warnings); originals from the Objaverse 1.0 mirror. One species-specific script, `blender/batch-c/paint_colours.py`, paints countershaded vertex colours on an uncoloured scan so `hero-dpp/bake_colours.py` can bake them into a texture.

Sources:

- Iguanodon: Digital3dWorld (zisisbad), "Iguanodon", uid `2dae61d169e346829b85998526091107` (2020, 285k triangles, textured, walking on all fours). Its tags mention _Jurassic World_; looked at by eye: a realistic quadrupedal sculpt, not a rip.
- Pachycephalosaurus: seirogan, "Pachycephalosaurus", uid `e26e52b6194b499fa86361245919eb4a` (2020, 489k triangles, textured; the static upload, not the animated copy `740349873ae244ef8a19155b525d9193`).
- Maiasaura: Dino Dan (DinoDanDragonMan), "Maiasaura With Rig", uid `3da9f211ae304bd0afd1d15a290eabbd` (2022, 18k triangles, rigged, no animation; 4096 px textures).
- Psittacosaurus: SCANOLOGY_3D (scanology), "Psittacosaurus", uid `091012f509cd4ed5b6e78580d1abbfa9` (2018, 754k triangles): a blue-laser scan of a sculpted model, with no colours or UVs.

Rejected: gutaro's "iguanodon_export" (`8b07c7cc…`, an older upright, bumpy-skinned look) and NeoPops' "Iguanodon-3DFORMeu" (`bc0e0a92…`, untextured grey, 500k triangles); hamzalippisch's "Toonish Psittacosaurus" (a cartoon). **Lambeosaurus was dropped**: the only CC BY Lambeosaurus in Objaverse 1.0, budiastuti1271's (`e5ae05eb3dc24fff846c6ab1f4fe1998`), has a backward-hooked crest unlike Lambeosaurus's hatchet crest, a stray black blob above the head, a fringe of box spikes and no colour texture (its tags list many species, so it looks like a generic hadrosaur); the same author's other upload is a Minecraft model. None of the backups worked either: the only Corythosaurus is a 3k-triangle box model (nicolacsikora, `bfff5404…`), the only Edmontosaurus life model has 572 triangles (Danger_Floof), and Objaverse 1.0 has no Ouranosaurus or Hypsilophodon (searched with paging through the Sketchfab API, CC BY and CC0). No CC BY or CC0 skeletons of any of the four are in Objaverse 1.0, so all four are Life only.

```sh
P=scripts/models/blender
# Iguanodon: drop the 16 m ground plane (Object_4) and two loose parts under the feet (Object_7, Object_8).
$B -P $P/hero-dpp/normalise.py -- igu-source.glb igu_master.glb 10 --keep '^Object_[2356]$' --head -y --name Iguanodon
# Pachycephalosaurus: eight mirrored parts, joined.
$B -P $P/hero-dpp/normalise.py -- pachy-source.glb pachy_master.glb 4.5 --name Pachycephalosaurus
# Maiasaura: keep the body (drop the helper Icosphere); auto picked the tail end, so the head is given.
$B -P $P/hero-dpp/normalise.py -- maia-source.glb maia_n.glb 9 --keep 'Object_93' --head -y --name Maiasaura
$B -P $P/hero-dpp/subdivide.py -- maia_n.glb maia_master.glb
# Psittacosaurus: uncoloured scan, painted dark above and pale below, then baked.
$B -P $P/hero-dpp/normalise.py -- psitta-source.glb psitta_n.glb 2 --name Psittacosaurus
$B -P $P/batch-c/paint_colours.py -- psitta_n.glb psitta_paint.glb '#5c4024' '#e8d3a5' 0.35
$B -P $P/hero-dpp/bake_colours.py -- psitta_paint.glb psitta_master.glb 150000 2048
# Variants: <full tris> <lod tris> <ar tris>
#   igu 120000 25000 60000 (10 m), pachy 120000 25000 60000 (4.5 m), maia 1000000 25000 60000 (9 m), psitta 100000 18000 50000 (2 m)
$B -P $P/variant.py -- igu_master.glb v_igu_full.glb 120000 1024 0 10
$B -P $P/variant.py -- igu_master.glb v_igu_lod.glb  25000  512  0 10
$B -P $P/variant.py -- igu_master.glb v_igu_ar.glb   60000  1024 0 10
# ...the same three for pachy, maia and psitta with the numbers above, then for each <id>:
$GT optimize v_<s>_full.glb <id>-life.glb     --compress meshopt --simplify false --texture-compress webp --texture-size 1024
$GT optimize v_<s>_lod.glb  <id>-life-lod.glb --compress meshopt --simplify false --texture-compress webp --texture-size 512
$GT optimize v_<s>_ar.glb   ar_tmp.glb        --compress false --simplify false --texture-compress auto --texture-size 1024 --sparse false
$GT jpeg ar_tmp.glb <id>-life-ar.glb --quality 85 --formats '*'
# Hotspot probes (positions read off the n-side.png pictures):
# igu:    {"beak":{"front":[2.95],"tol":0.2},"cheeks":{"side":[4.6,2.85],"tol":0.1},"tongue":{"side":[4.26,3.3],"tol":0.08},"thumb":{"side":[2.54,0.35],"tol":0.15},"legs":{"side":[0.69,1.79],"tol":0.2},"feet":{"side":[0.27,0.2],"tol":0.15},"tail":{"top":[-3.5]},"skin":{"top":[0.5]}}
# pachy:  {"dome":{"highest":[]},"knobs":{"side":[1.49,1.93],"tol":0.06},"beak":{"front":[1.68],"tol":0.08},"eyes":{"side":[1.92,1.87],"tol":0.05},"arms":{"side":[1.45,0.82],"tol":0.08},"legs":{"side":[0.5,0.6],"tol":0.12},"tail":{"top":[-1.5]}}
# maia:   {"beak":{"front":[2.23],"tol":0.15},"crest":{"top":[3.65],"tol":0.1},"eyes":{"side":[3.9,2.41],"tol":0.08},"teeth":{"side":[4.15,2.1],"tol":0.1},"arms":{"side":[2.41,0.56],"tol":0.15},"legs":{"side":[0.87,1.18],"tol":0.2},"tail":{"top":[-2.0]}}
# psitta: {"beak":{"front":[0.88],"tol":0.04},"horns":{"side":[0.77,0.85],"tol":0.05},"hands":{"side":[0.59,0.47],"tol":0.05},"legs":{"side":[0.055,0.34],"tol":0.06},"feet":{"side":[0.19,0.01],"tol":0.05},"tail":{"top":[-0.6],"tol":0.05},"skin":{"top":[0.1],"tol":0.05}}
$B -P $P/hero-dpp/hotspots.py -- public/models/<id>-life.glb <s>_probes.json <s>_hotspots.json
```

| File | Size | Triangles |
|---|---|---|
| `iguanodon-life.glb` | 0.83 MB | 120k |
| `iguanodon-life-lod.glb` | 0.23 MB | 25k |
| `ar/iguanodon-life-ar.glb` | 1.8 MB | 60k |
| `pachycephalosaurus-life.glb` | 1.6 MB | 120k |
| `pachycephalosaurus-life-lod.glb` | 0.49 MB | 25k |
| `ar/pachycephalosaurus-life-ar.glb` | 3.7 MB | 60k |
| `maiasaura-life.glb` | 0.81 MB | 108k |
| `maiasaura-life-lod.glb` | 0.22 MB | 25k |
| `ar/maiasaura-life-ar.glb` | 1.6 MB | 60k |
| `psittacosaurus-life.glb` | 2.0 MB | 100k |
| `psittacosaurus-life-lod.glb` | 0.45 MB | 18k |
| `ar/psittacosaurus-life-ar.glb` | 3.8 MB | 50k |

### Regaliceratops (batch C, fifth Creature)

Lambeosaurus and its backups failed (above), so a second search covered chasmosaurus, centrosaurus, pachyrhinosaurus, pentaceratops, kosmoceratops, einiosaurus, tenontosaurus, dracorex, stygimoloch, hypacrosaurus, shantungosaurus, muttaburrasaurus, leaellynasaura, gasosaurus, hadrosaurus, olorotitan, saurolophus, prosaurolophus, gryposaurus and brachylophosaurus, plus "hadrosaur", "ceratopsian", "ornithopod" and similar (Sketchfab API, CC BY and CC0, paged, matched against Objaverse 1.0). Rejected: badanon1's Pachyrhinosaurus (`ca69c20b…`, a blocky toy), Danger_Floof's Olorotitan (`3d73fcef…`, 2k triangles), a "Jurassic World Evolution" Muttaburrasaurus (a game rip), a Shantungosaurus head only, single bones for Brachylophosaurus and Hadrosaurus, and budiastuti1271's low-detail Torosaurus; the rest had no Objaverse model.

Source (CC BY 4.0, checked with `npm run models:find -- --uid fb292480dc88483f919c3b11637da3da` on 2026-12-14, no NoAI tag, no warnings): Julian Johnson-Mortimer (FreddyFoxFreddy), "Regaliceratops", uid `fb292480dc88483f919c3b11637da3da` (2020, 1.49 million triangles; the artist of our Spinosaurus).

The source is split into 30 pieces with open seams, so collapse decimation stalled at 32k triangles for the LOD. `blender/batch-c/weld.py` welds the seams first (a 0.00001 m distance; 0.0005 m merged the eyelids and horns into the skin and made spikes).

```sh
$B -P $P/hero-dpp/normalise.py -- regali-source.glb regali_n.glb 5 --head +y --name Regaliceratops
$B -P $P/batch-c/weld.py -- regali_n.glb regali_master.glb 0.00001     # 1.53M -> 745k vertices
$B -P $P/variant.py -- regali_master.glb v_regali_full.glb 120000 1024 0 5
$B -P $P/variant.py -- regali_master.glb v_regali_lod.glb  25000  512  0 5
$B -P $P/variant.py -- regali_master.glb v_regali_ar.glb   60000  1024 0 5
# then the same three $GT optimize commands and $GT jpeg as above, with regaliceratops-life*.glb names
# probes: {"nose-horn":{"top":[2.3],"tol":0.08},"brow-horns":{"top":[1.96],"tol":0.06},"frill":{"highest":[]},"beak":{"front":[0.85],"tol":0.15},"skull":{"side":[1.86,1.33],"tol":0.06},"legs":{"side":[0.55,0.4],"tol":0.12},"size":{"top":[0.0]},"skin":{"side":[-0.3,1.0],"tol":0.15}}
$B -P $P/hero-dpp/hotspots.py -- public/models/regaliceratops-life.glb regali_probes.json regali_hotspots.json
# Print copy: the open mouth leads into a hollow body (a 2.8 m boundary loop), which made a thin hollow shell
# (4.5 cm³), so holes are closed first; make_all.sh does the same.
$B -P $P/batch-c/fill_holes.py -- public/models/ar/regaliceratops-life-ar.glb regali_print_src.glb
$B -P $P/print/make_print.py -- regali_print_src.glb public/models/print/regaliceratops-life.stl 150 0.6 60000 base 0
```

| File | Size | Triangles |
|---|---|---|
| `regaliceratops-life.glb` | 1.3 MB | 120k |
| `regaliceratops-life-lod.glb` | 0.29 MB | 25k |
| `ar/regaliceratops-life-ar.glb` | 2.0 MB | 60k |

## Batch A: Carnotaurus, Dilophosaurus, Ceratosaurus, Suchomimus, Baryonyx

Made by following [docs/adding-a-creature.md](../../docs/adding-a-creature.md). Species-specific helpers are in `blender/batch-a/`: `drop_base.py` (cuts away a display base, optionally keeping toes by hue and filling holes), `paint.py` (vertex-colour countershading, bands, ivory teeth and claws, eyes for an unpainted sculpt), `shrink_textures.py` (keeps one material's textures sharp and shrinks the rest, so AR files stay under 5 MB), `probe.py` (hotspot/bone probes that report empty probes instead of crashing, plus a `point` probe), `closeup.py` (zoomed marker renders) and `print_prep.py` (welds, fills holes and optionally solidifies an open sculpt before `make_print.py`).

Sources (all from the Objaverse 1.0 mirror; licences from the Sketchfab API on 2026-12-14):

- Carnotaurus Life: Cenker Turhan (cenkerturhan1), "CARNOTAURUS", uid `ab2350d7cd7e4727ad6052edfceb35c9`, CC BY 4.0.
- Carnotaurus Fossil: Magorius, "Carnotaurus sastrei (skeleton)", uid `04c8d6e0e1794091aeae0d2f54cca43b`, CC BY 4.0. Same length as the Life model but not aligned to it.
- Dilophosaurus: DanielWalsh (IagoMendez), "Dilophosaurus wetherilli", uid `b3759df0c7e94c05a1b840d713f94de9`, CC BY 4.0. Tagged _jurassicpark_ and "inspired by" the film; looked at by eye: the artist's own sculpt (Spanish material names), no frill.
- Ceratosaurus: Daniel Hudson (fireglowstudios), "Near-Accurate Ceratosaurus", uid `8068f3c7b8924def901ec4c1172b4cc2`, CC BY 4.0. 18k triangles, so subdivided once.
- Suchomimus: Sebas02, "Suchomimus tenerensis sculpt", uid `709a83fd8ffe47bc9e3d95d329edd6c9`, CC BY 4.0. Unpainted; colours are self-made.
- Baryonyx: AD&D 4D (add4d), "Baryonix- Walkeri", uid `3e97de2fef8240edac9244c55ed6fcb3`, CC0. Display base removed.

Rejected: Carnotaurus `548c9a…` (on a rock, curled tail) and `54f8dd…` (grey, untextured); Dilophosaurus by budiastuti `3f8fd95a…` (grey, film frill) and an ARK model `2a23be30…`; Ceratosaurus by seirogan `12dac9c1…` (bust only), budiastuti `1b8289da…` (grey, cone horn), lazaronogueira832's three uploads (same triangle count as an upload titled "Jurassic World Evolution", so treated as a rip) and Spookee (3.8k triangles); Baryonyx by budiastuti `1b996dd5…` ("from Pikabobalex", not the uploader's own) and Fantomac (LEGO); Suchomimus by budiastuti `8e99b397…` (spiky back); several ARK Suchomimus/Baryonyx rips. No CC BY or CC0 skeleton was found for the other four.

```sh
P=scripts/models/blender
# Carnotaurus Life
$B -P $P/hero-dpp/normalise.py -- carno-source.glb carno_master.glb 7.8 --head -y --name Carnotaurus
$B -P $P/batch-a/shrink_textures.py -- carno_master.glb carno_master2.glb '^BODY' 256 --no-mr 0.7
$B -P $P/variant.py -- carno_master2.glb v_full.glb 100000 1024 0 7.8   # LOD 20000 512, AR 60000 1024
# Carnotaurus Fossil
$B -P $P/hero-dpp/normalise.py -- carnofossil-source.glb carnofossil_n.glb 7.8 --head +x
$B -P $P/variant.py -- carnofossil_n.glb v_full.glb 150000 1024 60 7.8  # LOD 32000 512 60, AR 80000 1024 60
# Dilophosaurus
$B -P $P/hero-dpp/normalise.py -- dilo-source.glb dilo_master.glb 7.0 --head +y --keep '^Object' --name Dilophosaurus
$B -P $P/batch-a/shrink_textures.py -- dilo_master.glb dilo_master2.glb '^Cuerpo' 256
# Ceratosaurus
$B -P $P/hero-dpp/normalise.py -- cerato-source.glb cerato_master0.glb 6 --head -y
$B -P $P/hero-dpp/subdivide.py -- cerato_master0.glb cerato_master.glb
# Suchomimus
$B -P $P/hero-dpp/normalise.py -- sucho-source.glb sucho1_n.glb 10 --head auto
$B -P $P/batch-a/paint.py -- sucho1_n.glb sucho_paint.glb '#5f5134' '#cdbb92' '#2f271a' --bands 16 --ivory-max 3000 --eye 4.19,2.63,0.05
$B -P $P/hero-dpp/bake_colours.py -- sucho_paint.glb sucho_master.glb 150000 2048
# Baryonyx
$B -P $P/hero-dpp/normalise.py -- bary-source.glb bary_n.glb 9 --head auto
$B -P $P/batch-a/drop_base.py -- bary_n.glb bary_nb4.glb 1.1 --keep-hue 33,70,0.42,0.45 --min-toe 400 --fill-holes 40
# Dilophosaurus, Ceratosaurus, Suchomimus, Baryonyx variants: 120000 1024 / 25000 512 / 60000 1024.
# Compress exactly as for Allosaurus (meshopt + WebP; AR without extensions, JPEG 85).
# Print copies of the two open sculpts (make_all.sh builds the other four from the AR files):
$B -P $P/batch-a/print_prep.py -- sucho_paint.glb print_sucho.glb 0.002
$B -P $P/batch-a/print_prep.py -- bary_nb4.glb print_bary.glb 0.01 --solidify 0.1
$B -P $P/print/make_print.py -- print_sucho.glb public/models/print/suchomimus-life.stl 150 0.6 60000 base 0
$B -P $P/print/make_print.py -- print_bary.glb  public/models/print/baryonyx-life.stl  150 0.6 60000 base 0
# Hotspots and the 20 Carnotaurus bone labels: batch-a/probe.py, checked with batch-a/closeup.py --marks.
```

| Creature | Desktop | LOD | AR |
|---|---|---|---|
| carnotaurus life | 1.47 MB, 100k | 0.45 MB, 20k | 2.95 MB, 60k |
| carnotaurus fossil | 1.51 MB, 150k | 0.47 MB, 32k | 2.79 MB, 80k |
| dilophosaurus | 0.88 MB, 97k | 0.40 MB, 25k | 2.27 MB, 60k |
| ceratosaurus | 0.98 MB, 109k | 0.28 MB, 25k | 2.30 MB, 60k |
| suchomimus | 1.82 MB, 120k | 0.35 MB, 25k | 4.23 MB, 60k |
| baryonyx | 1.02 MB, 120k | 0.30 MB, 25k | 2.34 MB, 60k |

## Batch B: Gallimimus, Utahraptor, Therizinosaurus, Deinonychus, Deinocheirus

Made by following [docs/adding-a-creature.md](../../docs/adding-a-creature.md). Licences checked with `npm run models:find -- --uid <uid>` against the Sketchfab API on 2026-12-14 (all CC BY 4.0, no NoAI tag, no game/film warning); originals from the Objaverse 1.0 mirror. Batch-B-only scripts are in `blender/batch-b/` (the shared scripts are unchanged):

- `raptor_feathers.py`: a general copy of `hero/velociraptor_feathers.py` with the body/eye/wing materials, the animal's length and the feather length as options (and `--eye-at` for sculpts without an eye part). Replaces a source feather picture with a self-made one and adds self-made contour-feather cards.
- `paint_skin.py`: bakes a self-made countershaded skin texture (CC0) into the UVs of a model with no colour texture.
- `tidy.py`: turns a model 180°, raises material roughness and drops loose parts inside boxes (stray claws).
- `side_any.py`: a `side` hotspot probe without the x > 0 limit, for heads turned to the left.
- `look.py`, `mark.py`, `profile.py`, `actions.py`, `materials.py`: check renders (whole model, hotspot balls), a side profile for writing probes, and listings of animations and material wiring.

Sources:

- Gallimimus Life: Skinny (SkinnyDoesModels), "Blender | Gallimimus", uid `4993970ad48f41af813e65f202acaf41` (2021). Bare skin (the artist's own texture); posed from frame 7 of its run cycle.
- Utahraptor Life: Skinny (SkinnyDoesModels), "Non paleo-accurate Utahraptor v3 (kinda crappy)", uid `c6827d63a8014182a721e59245ea3bc2` (2021). Has feathered arms, tail fan and head crest whose feather picture (material `feather-4`, as on our Velociraptor source by the same artist) is replaced with a self-made one.
- Therizinosaurus Life: Julian Johnson-Mortimer (FreddyFoxFreddy), "Therizinosaurus", uid `1fa8b9e2dd4b40c9b8ffcaead0bd8e66` (2020; the artist of our Spinosaurus; "your welcome to use the model for anything").
- Deinonychus Life: MrTomas, "Deino-low", uid `0c60abadfe6240428936c37e2ee368e3` (2018; a student's own ZBrush/3ds Max sculpt). It has only a normal map, so the skin is painted.
- Deinocheirus Life (the fifth Creature, added later): Julian Johnson-Mortimer (FreddyFoxFreddy), "Deinocheirus", uid `893d4de08a9e4788938d370b8ad72c17` (2019; 640k triangles, the artist's own textures). Used as it is apart from scale and decimation. It shows only fuzz on the head and neck (black hair-strand geometry), no tail feather fan, and the skin is glossy (its roughness is driven through math nodes, so `tidy.py` can't change it).

Rejected (looked at by eye with `preview.py`/`batch-b/look.py`):

- Gallimimus: sekiri's "Sanchuryu (Gallimimus)" (`59d20a04…`): a photogrammetry scan of a museum statue on its plinth, in three overlapping layers; a scan of someone else's sculpture.
- Compsognathus (`5be34917…`, lazaronogueira832, "Dodogamer"): **rejected as a likely game rip**. No tags or description, game-style names (`Compy_arm`, `Compsognathus_D`), and the account's other uploads include "Spinosaurus Jurassic wolrd evolution", "Mobile - Jurassic World Alive - Hydra Boa" and Pokémon models (Charizard, Raikou, "Pm0245_00_00_prefab"). No other CC BY/CC0 Compsognathus is in Objaverse 1.0.
- Utahraptor: SkinnyDoesModels' "Featherless Utahraptor" (`0aca7410…`): broken rig (the tail curls round in a U in every frame), cartoonish blue stripes; the v3 model by the same artist is better. victory_'s "Dinosaur Utahraptor Jurassic Park" is 1.6k triangles.
- Oviraptor: Pikawut's "Oviraptor Run" (`c3ab2cfb…`): the model is not an oviraptor (it has teeth and a Dilophosaurus-like crest; Oviraptor had a toothless beak), and the description says "Model done by someone else" with no credit. jtmathews11's "Oviraptor Run Animation" is 530 triangles. No other candidate.
- Therizinosaurus: karob's sculpt (`1a5efe3d…`): a stylised exam sculpt (blue, very short tufted tail); sciamop's (`bb632e2c…`): low poly, made as an _ARK_ fan model ("One of our favorite dinos in Ark").
- Coelophysis (backup): Digital Atlas of Ancient Life's CC0 scan (`e20f6c50…`) is a metal statue on a rock base, head down, untextured and tilted, so it would need re-orienting, base removal and painting; mschroyer's (`c8fee7a2…`) is a fossil slab, not a Life model; nebulousflynn's is NoAI.
- Fifth-Creature search (troodon, albertosaurus, gorgosaurus, daspletosaurus, ornithomimus, struthiomimus, citipati, sinosauropteryx, herrerasaurus, cryolophosaurus, megalosaurus, concavenator, mapusaurus, torvosaurus, yutyrannus, majungasaurus, deinocheirus, microraptor, austroraptor, pyroraptor, guanlong, monolophosaurus, rugops, abelisaurus, plus "theropod", "raptor dinosaur", "feathered dinosaur"): lazaronogueira832's Cryolophosaurus, Megalosaurus, Austroraptor and Pyroraptor are from the same likely game-rip account as the Compsognathus above; budiastuti1271's Troodon, Torvosaurus and Guanlong are from the account whose Eoraptor derives from a CC BY-NC model (see below), with no descriptions and other uploads named after _Jurassic World Alive_ creatures; FreddyFoxFreddy's "gorgosaurus head" is a head only; ouroborose's "Tiny Microraptor" is 1k triangles; Daspletosaurus only matches a humerus. CGC Studio's Struthiomimus (`5d609a61…`, CC BY, its own modelling video) is a possible backup that was not needed. No CC BY/CC0 result for the others.
- Eoraptor (backup): budiastuti1271's (`bc398891…`) says it was made from "Velociraptor motion_1", which is Kapi777's "Velociraptor 1+motions", licensed CC BY-NC: a derivative of a NonCommercial model.
- Deinonychus: Novasaur's (nova.saur) raptor basemeshes are anthropomorphic VRChat avatars; enaraartetxe's "Dromaeosaur" is a re-upload ("Model by Animaniac888 at Blendswap").

```sh
P=scripts/models/blender; BB=$P/batch-b
# Gallimimus: bake frame 7 of the run; drop the helper Icosphere
$B -P $P/hero-dpp/normalise.py -- gallimimus-source.glb galli_master.glb 6 --keep '^Object_' --action ArmatureAction --frame 7 --head -y --name Gallimimus
$B -P $P/variant.py -- galli_master.glb v_gallimimus_full.glb 1000000 1024 0 6   # all 41k triangles
$B -P $P/variant.py -- galli_master.glb v_gallimimus_lod.glb  25000   512  0 6
$B -P $P/variant.py -- galli_master.glb v_gallimimus_ar.glb   60000   1024 0 6
# then the usual three $GT optimize commands and $GT jpeg --formats '*' (see Allosaurus)

# Utahraptor v3: normalise, feather coat (7,000 cards), LOD on a 20k body with 2,200 bigger cards
$B -P $P/hero-dpp/normalise.py -- utahraptor-source.glb utah_n.glb 6 --keep '^Object_' --head -y --name Utahraptor
$B -P $BB/raptor_feathers.py -- utah_n.glb utah_feath.glb 7000 --body UtahRaptor --eye material --wing feather-4 --length 6
$B -P $P/variant.py -- utah_n.glb utah_n_lowbase.glb 20000 512 0 6
$B -P $BB/raptor_feathers.py -- utah_n_lowbase.glb utah_feath_lod.glb 2200 --body UtahRaptor --eye material --wing feather-4 --length 6 --feather-len 0.3
$B -P $P/variant.py -- utah_feath.glb     v_utahraptor_full.glb 1000000 1024 0 6   # desktop and AR (82k triangles)
$B -P $P/variant.py -- utah_feath_lod.glb v_utahraptor_lod.glb  1000000 512  0 6   # no decimation: it breaks the cards
$GT optimize v_utahraptor_full.glb utahraptor-life.glb     --compress meshopt --simplify false --texture-compress webp --texture-size 1024
$GT optimize v_utahraptor_lod.glb  utahraptor-life-lod.glb --compress meshopt --simplify false --texture-compress webp --texture-size 512
$GT optimize v_utahraptor_full.glb ar_tmp.glb --compress false --simplify false --texture-compress auto --texture-size 1024 --sparse false
$GT jpeg ar_tmp.glb utahraptor-life-ar.glb --quality 85 --formats png --pattern 'Image_*'   # feather pictures stay PNG

# Therizinosaurus: keep the adult's materials only (drops the babies and the feather cards), then turn
# it round (it came out facing -Z), drop the babies' loose claws and make the skin matt
$B -P $P/creature/normalise_life.py -- therizinosaurus-source.glb theri_n.glb 9.5 --keep-mats A_colA,A_col_B,claws1,nails1,material,Default_Material --head-mats material --strip-specular --name Therizinosaurus
$B -P $BB/tidy.py -- theri_n.glb theri_t.glb --turn --min-rough 0.6 --drop-box -3 3 -0.1 0.6 -6 -1 --drop-box -0.45 0.45 -0.1 0.5 -1.5 1.5 --drop-box -1 1 0.35 0.6 -1 0.5
$B -P $P/variant.py -- theri_t.glb v_therizinosaurus_full.glb 100000 1024 0 9.5   # also _lod (25000 512) and _ar (60000 1024)
# then the usual three $GT optimize commands and $GT jpeg --formats '*'

# Deinonychus: normalise, paint a skin texture, feather coat (6,000 cards); LOD as for Utahraptor
$B -P $P/hero-dpp/normalise.py -- deinonychus-source.glb deino_n.glb 3.4 --head auto --name Deinonychus   # picks +y
$B -P $BB/paint_skin.py -- deino_n.glb deino_p.glb 1024
$B -P $BB/raptor_feathers.py -- deino_p.glb deino_feath.glb 6000 --body material_0 --eye-at -1.43 1.81 --length 3.4
$B -P $P/variant.py -- deino_p.glb deino_p_lowbase.glb 20000 512 0 3.4
$B -P $BB/raptor_feathers.py -- deino_p_lowbase.glb deino_feath_lod.glb 2200 --body material_0 --eye-at -1.43 1.81 --length 3.4 --feather-len 0.1
# variants and compression as for Utahraptor, then also: $GT jpeg <ar> <ar> --quality 85 --formats png --pattern 'skin*'

# Deinocheirus: keep every mesh (the ".001" meshes are the arms, not duplicates)
$B -P $P/hero-dpp/normalise.py -- deinoch-source.glb dch_n.glb 11 --head -y --name Deinocheirus
$B -P $P/variant.py -- dch_n.glb v_deinocheirus_full.glb 80000 1024 0 11   # also _lod (20000 256) and _ar (50000 1024)
# then the three $GT optimize commands with --texture-size 768 (desktop), 256 (LOD), 768 (AR), and $GT jpeg --formats '*'

# Hotspots (hero-dpp/hotspots.py on the uncompressed v_*_full.glb; same coordinates as the finished files)
# galli: {"beak":{"front":[2.9],"tol":0.06},"hands":{"side":[1.85,1.15],"tol":0.12},"legs":{"side":[0.5,1.5],"tol":0.15},"feet":{"side":[1.0,0.06],"tol":0.08},"tail":{"top":[-1.6]}}
#        the head is turned left, so: $B -P $BB/side_any.py -- v_gallimimus_full.glb eyes:2.85:2.97:0.05 neck:2.52:2.4:0.08
# utah:  {"teeth":{"front":[1.9],"tol":0.1},"eyes":{"side":[2.49,2.14],"tol":0.06},"crest":{"top":[2.25],"tol":0.08},"arm-feathers":{"side":[1.5,1.3],"tol":0.15},"legs":{"side":[0.4,1.4],"tol":0.15},"plumage":{"top":[-0.5]}}
#        sickle claw: side_any.py sickle:0.45:0.3:0.05
# theri: {"beak":{"front":[6.5],"tol":0.1},"neck":{"side":[3.2,5.6],"tol":0.15},"arms":{"side":[2.3,3.6],"tol":0.2},"belly":{"side":[1.4,3.0],"tol":0.2},"legs":{"side":[1.0,2.8],"tol":0.25},"feathers":{"top":[0.4]},"tail":{"top":[-3.0]}}
#        claws: side_any.py claws:3.0:2.0:0.2
# dch:   {"beak":{"front":[4.85],"tol":0.1},"feathers":{"top":[4.1],"tol":0.1},"arms":{"side":[3.1,2.6],"tol":0.2},"claws":{"side":[3.8,1.3],"tol":0.15},"sail":{"top":[1.0]},"belly":{"side":[1.7,2.4],"tol":0.2},"legs":{"side":[0.4,1.6],"tol":0.2},"feet":{"side":[1.0,0.1],"tol":0.12},"tail":{"top":[-3.5]}}
# deino: {"teeth":{"front":[1.62],"tol":0.04},"eyes":{"side":[1.43,1.81],"tol":0.04},"hands":{"side":[1.15,0.8],"tol":0.08},"legs":{"side":[0.45,0.95],"tol":0.08},"plumage":{"top":[0.3]},"tail":{"top":[-1.0]}}
#        sickle claw: side_any.py sickle:0.74:0.2:0.03
$B -P $BB/mark.py -- v_deinonychus_full.glb deino_hotspots.json deino_mk   # check the balls sit on the right parts
```

| File | Size | Triangles |
|---|---|---|
| `gallimimus-life.glb` | 0.44 MB | 41k |
| `gallimimus-life-lod.glb` | 0.23 MB | 25k |
| `ar/gallimimus-life-ar.glb` | 1.3 MB | 41k |
| `utahraptor-life.glb` | 1.1 MB | 82k (68k body + 7,000 feather cards) |
| `utahraptor-life-lod.glb` | 0.42 MB | 24k (20k body + 2,200 feather cards) |
| `ar/utahraptor-life-ar.glb` | 4.0 MB | 82k |
| `therizinosaurus-life.glb` | 1.1 MB | 100k |
| `therizinosaurus-life-lod.glb` | 0.27 MB | 25k |
| `ar/therizinosaurus-life-ar.glb` | 2.0 MB | 60k |
| `deinonychus-life.glb` | 0.60 MB | 38k (26k body + 6,000 feather cards) |
| `deinonychus-life-lod.glb` | 0.33 MB | 24k (20k body + 2,200 feather cards) |
| `ar/deinonychus-life-ar.glb` | 2.2 MB | 38k |
| `deinocheirus-life.glb` | 1.8 MB | 80k |
| `deinocheirus-life-lod.glb` | 0.29 MB | 20k |
| `ar/deinocheirus-life-ar.glb` | 3.1 MB | 50k |

## The hundred procedural Creatures (2026-12-17)

One hundred Creatures were added at once, chosen so the timeline has dinosaurs from the Middle Triassic (Nyasasaurus, about 243 million years ago) to the end of the Cretaceous. Sourcing them the usual way was not possible. A scan of all 160 Objaverse 1.0 metadata shards found CC BY or CC0 Life models in Objaverse for fewer than 20 of the 250 candidate species, and most of those were skull scans, rigs without textures, toys or very low-poly models. The Sketchfab search API was also returning HTTP 504 at the time. So every one of these models is **self-made** (CC0) with a small procedural generator. These are simplified, stylised reconstructions, not sculpts.

`blender/procedural/`:

- `dino_lib.py`: pure-numpy body plans. `biped` covers theropods, early dinosaurs, prosauropods, small ornithopods, paravians, therizinosaurs and oviraptorosaurs. `quadruped` covers sauropods, stegosaurs, armoured dinosaurs, iguanodonts, hadrosaurs and ceratopsians. Each plan turns a few proportions into lofted elliptical tubes (body, neck, head, tail, limbs, toes) plus claws and eyes. Accessories add plates, spikes, tail spikes, clubs, osteoderms, sails and humps, crests (along or across the head), horns, cupped frills, feathered wings, tail fans and feather tufts. The same primitives also draw the side-on SVG picture.
- `specs.py`: the hundred species as short entries built on shared templates. `python3 specs.py` writes `specs/<id>.json`. Each spec also names its footprint type (`foot`) and its call style (`call`).
- `gen.py <spec> <out.glb> [--svg] [--anchors] [--preview]`: builds the primitives, voxel-remeshes them into one watertight solid (about 1/380 of the length), smooths it, adds fine scaly bumps and paints vertex colours. The paint uses countershading, mottling, cross-bands, spots and per-part colours (horns, claws, eyes, crests, frills, plates, feathers, beak and mouth line). It then scales the model to the real length (glTF +Z forward, feet on y = 0). `--anchors` writes Hotspot positions snapped to the surface, in metres.
- `build.sh <id> <work> [lengthM]`: the whole pipeline for one Creature:
  1. `gen.py`
  2. `hero-dpp/bake_colours.py`, 60k triangles, 1024 px base colour and normal map
  3. `variant.py` three times: desktop 60k, level of detail 15k at 512 px, AR 40k
  4. gltf-transform: Meshopt + WebP for desktop and LOD; no extensions + JPEG for AR
  5. `print/make_print.py`: 150 mm, 30k triangles, base

  It then copies the GLBs, STL and SVG into `public/`. It takes about 50 seconds per Creature.
- `footprint.py <kind> <seed> <out.svg> <alt>`: self-made footprint drawings for seven foot types (theropod, bird, ornithopod, prosauropod, sauropod, hadrosaur and quad).

Typical sizes are 0.4–0.6 MB desktop, about 0.2 MB LOD, 1.2–1.6 MB AR and 1.5 MB STL. The lengths come from the content log. Heights are measured on the finished model. Colours are guesses except where fossil pigment is known: Anchiornis, Archaeopteryx, Sinosauropteryx, Microraptor, Caudipteryx and Borealopelta are painted to match.

```sh
python3 scripts/models/blender/procedural/specs.py
bash scripts/models/blender/procedural/build.sh coelophysis ~/dino-work/work 3
blender -b --factory-startup -P scripts/models/blender/procedural/gen.py -- \
  scripts/models/blender/procedural/specs/coelophysis.json /tmp/c.glb --preview /tmp/c   # quick look
```

### The 200-Creature expansion (2026-12-17)

69 more Creatures were added with the same generator, bringing the total to 200. They were chosen to fill the quiet stretches of the timeline: the early Late Triassic (233–225 Ma), the latest Triassic, the late Early Jurassic (190–178 Ma), the Middle Jurassic, the earliest Cretaceous (145–135 Ma), 120–100 Ma and 100–80 Ma, plus a few well-known Late Cretaceous tyrannosaurs and ceratopsians. Their specs are the second block in `specs.py`, and `build.sh` builds them as before. Their 3D-print files were remade at 20k triangles (about 1 MB each, see `print/make_all.sh`) to keep the published site under its 900 MB budget.

`skeleton_plans.py` writes `src/data/skeleton-plans.json`: a small side-on body plan for every Creature without hand-drawn skeleton art, so Fossil Dig and Build a Dinosaur can draw a skeleton for all 200 (`src/features/games/skeletons/generated.ts`). Procedural Creatures reuse their spec; the Creatures with sourced models have a plan in the script built from the same templates. Run `python3 scripts/models/blender/procedural/skeleton_plans.py` after adding a Creature.

## Size view reference models (grown-up, child, bus, house, football goal)

The things Size view compares Creatures with (PRD S1, S3) are sourced models too, kept in `public/models/reference/`. They stand as they are, side-on to the camera, so `blender/reference/normalise.py` turns each one with its length along glTF +X and its front to +Z (the camera), scales it evenly so one measure is exact, and puts its feet on y = 0. The sizes in `src/features/size/references.ts` are the measured bounding boxes it prints, so the scene can scale each model by the measure it is compared by and every number stays true. "A Child" is rescaled at run time to the height a grown-up sets in Settings.

Sources (all CC BY 4.0, licences and tags checked with `npm run models:find -- --uid <uid>` against the Sketchfab API on 2026-12-14, no NoAI tags; originals from the Objaverse 1.0 mirror):

- Grown-up: jetsu, "Man In Suit", uid `7668c90721144544b3a929edf9eeac9c`
- Child: deepanshu.zhakaas, "Kid Character", uid `ba6358fba7f04d47b137b6bea0a58715`
- Bus: Rene Koh (ReneKoh), "AEC Regent III", uid `b5748f1728cd48d09b7eed65cfbca4da` (a London bus)
- House: GiyoP, "Brick House", uid `a6c4c1a33f7d461184611b78d8c5e9be`
- Football goal: minahilimran, "Football Goal", uid `132e8183b9864a628ebdd201c2df3763`

Rejected: "Gary Fixter Football Goal" (garyfixter, uid `3001e42d65d3486ba56da3a36d6e5219`) looked good, but its description is unrelated spam and the same model is uploaded by several other accounts, so its maker is uncertain. jetsu's "Boy" (uid `528bcfc73ba94870ac8e7164a36b5c41`) has toddler-like proportions; mbuannoart's "Suburban House" is weathered and American-style; davimfs7's "Soccer Goal" is a small practice goal.

```sh
R=scripts/models/blender/reference/normalise.py
# <src> <out> <fit: height|length> <metres> [options]; --front is where the source's front points now.
$B -P $R -- man-src.glb   grown-up.glb      height 1.75 --drop '^floor' --subdivide 1 --name Grown-up
$B -P $R -- kid-src.glb   child.glb         height 1.2  --strip-vertex-colours --lower-arms 0.135,0.85,18 --name Child
$B -P $R -- bus-src.glb   bus.glb           length 7.9  --front -z --to +x --max-tris 150000 --max-tex 1024 --keep-alpha 'glass|headlights' --name Bus
$B -P $R -- house-src.glb house.glb         height 9    --max-tris 60000 --max-tex 1024 --name House
$B -P $R -- goal-src.glb  football-goal.glb length 7.32 --front +x --drop '^(Plane|Icosphere|Cube_)' --colour cylinder=#f4f4f4 --name Goal
# Then, for each file:
$GT optimize <name>.glb public/models/reference/<name>.glb --compress meshopt --simplify false --texture-compress webp --texture-size 1024
```

Notes: the Kid Character multiplies its skin texture by black vertex colours, so they are stripped; its A-pose arms are swung 18° down about the shoulders. The bus keeps its see-through glass (so the seats show) and faces right, like the Creatures. The goal's grass and ball are removed and its turquoise posts painted white.

| File | Size | Triangles | Size in metres (length × height × depth) |
|---|---|---|---|
| `reference/grown-up.glb` | 0.11 MB | 22k | 0.57 × 1.75 × 0.30 |
| `reference/child.glb` | 0.43 MB | 26k | 0.44 × 1.20 × 0.36 |
| `reference/bus.glb` | 1.6 MB | 150k | 7.90 × 4.10 × 2.88 |
| `reference/house.glb` | 0.52 MB | 60k | 5.24 × 9.00 × 6.18 |
| `reference/football-goal.glb` | 0.29 MB | 26k | 7.32 × 2.49 × 2.41 |

## Licence re-check on the model pages (2026-12-14, #106 and #109)

PRD §10.2 rule 7 says to re-check each model's licence on its own page before release. Every sourced model was checked twice: on its Sketchfab page (the server-rendered HTML, which holds the same licence box, author line and tags a browser shows) and through the public API (`npm run models:find -- --uid <uid>`). Sketchfab kept refusing page requests from this machine (HTTP 202 bot checks) for the models marked †, so those were checked through the API only. The API returns the same licence, author and tag fields the page displays. A grown-up opening those pages in a browser is a quick extra check.

| Model (Credit id) | Licence on the page | Author on the page | Tags and notes | Result |
|---|---|---|---|---|
| Tyrannosaur Fight (`joel-anderson-tyrannosaur-fight`) | CC Attribution (CC BY 4.0) | Joel Anderson (@joel3d) | No NoAI tag; no third-party note | OK |
| Tyrannosaurus Rex skeleton (`rigsters-t-rex-skeleton`) | CC BY 4.0 | Rigsters | No NoAI tag; no third-party note | OK |
| Triceratops dinosaur (`wojciechmiedziocha-triceratops`) | CC BY 4.0 | wojciechmiedziocha | No NoAI tag | OK |
| Animated triceratops skeleton (was `zacxophone-triceratops-skeleton`) | CC0 | Zacxophone | **Tagged `noai`.** It does derive from the Smithsonian's CC0 scan, as its description says. | **Removed**: the Triceratops Fossil view is gone (see the Hero set section) |
| Stegosaurus (`pusztaiandras-stegosaurus`) | CC BY 4.0 | PAndras (@PusztaiAndras) | No NoAI tag | OK |
| Low poly Velociraptor rigged (`skinnydoesmodels-velociraptor`) | CC BY 4.0 | Skinny (@SkinnyDoesModels) | No NoAI tag. The description says "I didn't make the feather texture", which we had already replaced with a self-made one | OK; Credit author now "Skinny (SkinnyDoesModels)" |
| Brachiosaurus (`savounited-brachiosaurus`) | CC BY 4.0 | Pumpkin (@savounited) | No NoAI tag. "Third-party" appears only in "No third-party renderer or plug-ins needed" | OK; Credit author now "Pumpkin (savounited)" |
| Spinosaurus (`freddyfoxfreddy-spinosaurus`) | CC BY 4.0 | Julian Johnson-Mortimer (@FreddyFoxFreddy) | No NoAI tag; "your welcome to use it for anything" | OK; Credit author now names him: "Julian Johnson-Mortimer (FreddyFoxFreddy)" |
| Ankylosaurus (`inalaatzu-ankylosaurus`) | CC BY 4.0 | InaLaAtzu | No tags | OK |
| diplodocus_low (`alejandrorg25-diplodocus-low`) † | CC BY 4.0 | AlejandroRG25 | No tags | OK |
| Flying Pterodactyl (`dudeperfecto8o-flying-pterodactyl`) † | CC BY 4.0 | dudeperfecto8o | No tags; no description | OK, with the provenance decision below |
| 2284_Zararsiz_Dalila_Surface_Parasaurolophus (`hepl3d-parasaurolophus`) † | CC BY 4.0 | HEPL3D | Tags: parasaurolophus, zbrush, dinosaur | OK (the maker's name comes from the model title) |
| Allosaurus (`pusztaiandras-allosaurus`) † | CC BY 4.0 | PAndras (@PusztaiAndras) | No tags | OK (licence part of #122) |

None of the CC BY models' pages adds NonCommercial, NoDerivatives or ShareAlike terms. The Credits page shows each Credit's title, author, licence and changes. Behind the Parent gate it also links the source page and, since #106, the licence's legal text, which CC BY 4.0 §3(a)(1)(C) requires. `src/data/licences.test.ts` checks that every Credit's licence has a link.

### Pteranodon provenance decision (#109)

**Decision: keep the model, and credit the earliest upload.** Reasons:

- dudeperfecto8o's upload (2020-12-24) is the earliest copy on Sketchfab. It is marked CC BY 4.0 and has had no takedown in four years (925 downloads).
- The later copies (for example oscar.lopez.riviello's "Pteranodon (Animated)", 2021-06-04, also CC BY 4.0) credit no one earlier.
- Three web searches on 2026-12-14 (Sketchfab, CGTrader, TurboSquid, Fab, Open3dModel and others came up) found no earlier listing of this model. That makes an original elsewhere less likely, but it doesn't rule one out.
- There is no openly licensed alternative in Objaverse 1.0. The only other Pteranodon there is the same model re-uploaded, plus a fossil slab.

**Risk:** the account uploaded only this model and a "Landing jet" (with no licence) on the same day, which is typical of a re-upload. If an original maker ever turns up, credit them or replace the model. The nearest fallback is featherdragonheartman18's "Geosternbergia" (uid `f86483edb64a4631a51dd254ada075db`, CC BY 4.0, in Objaverse), a close relative that was once called _Pteranodon sternbergi_.

## Skeleton explorer: HD T. rex Fossil and bone labels

The Skeleton explorer (`/skeleton`) shows a Fossil model close up, with every labelled bone named. It loads `models.fossil.hd` on capable devices and the LOD file on light ones.

The Rigsters scan is only 250k triangles with one 1024 px colour picture, and the desktop Fossil file already ships all of it, so a sharper copy cannot come from the source alone. `blender/skeleton/bake_ao.py` adds detail the picture lacks. It bakes ambient occlusion from the full geometry (the gaps between bones, the eye sockets, the folds of each vertebra) into a 2048 px picture. It then multiplies that by the original JPEG colours, upscaled to the same size, and makes the material matte bone (roughness 0.78). The original JPEG comes from the source download, because our WebP copy has been re-encoded once.

```sh
W=~/dino-work/main/work
# Decode our Fossil file (Meshopt + quantisation) so Blender can read it, and pull out the source JPEG.
npx @gltf-transform/cli optimize public/models/t-rex-fossil.glb $W/dec1.glb --compress false --simplify false --texture-compress false --join false --weld false --prune false
npx @gltf-transform/cli dequantize $W/dec1.glb $W/dec2.glb
# (src-colour.jpg: the one image in the Objaverse source GLB, read with python3 -I)
blender -b --factory-startup -P scripts/models/blender/skeleton/bake_ao.py -- $W/dec2.glb $W/hd_raw.glb 2048 --base $W/src-colour.jpg --samples 48
npx @gltf-transform/cli optimize $W/hd_raw.glb t-rex-fossil-hd.glb --compress meshopt --simplify false --texture-compress webp --texture-size 2048
```

| File | Size | Triangles | Texture |
|---|---|---|---|
| `t-rex-fossil-hd.glb` | 2.3 MB | 250k | 2048 px WebP (colour × baked occlusion) |

Bone label positions (`bones` in the Creature entry) come from `blender/skeleton/bones.py`. `--grid` renders a side view with a 0.5 m grid to read z and y values off. A probes file then snaps each label to the bone surface nearest that point, on the +x side (or the nearest point to a given x), and renders side and front check pictures with a red dot on each label. Check every dot sits on the right bone before copying the positions in.

```sh
blender -b --factory-startup -P scripts/models/blender/skeleton/bones.py -- $W/hd_raw.glb --grid grid
blender -b --factory-startup -P scripts/models/blender/skeleton/bones.py -- $W/hd_raw.glb trex-bones.json trex-bones-out.json chk
```

The T. rex probes used (glTF z, y in metres; `r` is the search radius):

```json
{"skull":{"at":[5.4,2.95],"r":0.12},"lower-jaw":{"at":[5.47,2.21],"r":0.12},"teeth":{"at":[5.88,2.61],"r":0.1},
 "cervical-vertebrae":{"at":[4.46,3.26],"r":0.12},"dorsal-vertebrae":{"at":[2.7,3.39],"r":0.1},"ribs":{"at":[2.97,2.55],"r":0.1},
 "scapula":{"at":[3.68,2.58],"r":0.12},"humerus":{"at":[3.58,2.28],"r":0.1},"forearm":{"at":[3.42,1.85],"x":0.45},
 "hand":{"at":[3.34,1.72],"r":0.14},"ilium":{"at":[1.01,3.22],"r":0.12},"pubis":{"at":[1.3,1.87],"r":0.12},
 "ischium":{"at":[0.14,2.28],"r":0.12},"femur":{"at":[1.42,2.51],"r":0.12},"tibia":{"at":[1.45,1.47],"r":0.1},
 "fibula":{"at":[-0.14,1.4],"r":0.1},"metatarsals":{"at":[1.32,0.62],"r":0.1},"toes":{"at":[1.89,0.11],"r":0.1},
 "caudal-vertebrae":{"at":[-2.03,2.89],"r":0.1},"chevrons":{"at":[-1.35,2.61],"r":0.1}}
```

The extra Life Hotspots added to the first eleven Creatures on 2026-12-14 were placed the same way: a `--grid` render of each `*-life.glb`, then `hero-dpp/hotspots.py` `side` probes (Spinosaurus's eyes and thumb claws with `bones.py`, because its arm is on the −x side).

## 3D-print files (#85, PRD C6)

`public/models/print/*.stl` are print-ready copies of the AR GLBs, offered behind the Parent gate on the 3D-printable models page (`/printables/3d-models`). Every source model is CC BY 4.0 or CC0 (or self-made), which allow changed copies to be shared, so each model Credit has `"print3d": true` and lists its STL.

`blender/print/make_print.py` makes one file: it joins the meshes, scales the longest horizontal side to 150 mm, optionally thickens thin parts (`inflate_mm`, used for the skeletons), adds a support (an oval `base` under the feet that also reaches under the body's centre, or a `stand` with a post for flying poses), voxel-remeshes everything into one closed surface (0.6 mm voxels), keeps only the largest shell, decimates to 60k triangles, fixes inside-out normals and refuses to export anything non-manifold. `blender/print/make_all.sh` (`npm run print-models`) rebuilds all of them with the settings below.

| File | Support | Inflate | Size (mm) | Size |
|---|---|---|---|---|
| `allosaurus-life.stl` | base | 0 | 38 × 150 × 50 | 3.0 MB |
| `amargasaurus-life.stl` | base | 0 | 26 × 150 × 75 | 2.9 MB |
| `ankylosaurus-life.stl` | base | 0 | 40 × 150 × 61 | 3.0 MB |
| `baryonyx-life.stl` | base | 0 | 37 × 150 × 49 | 3.0 MB |
| `brachiosaurus-life.stl` | base | 0 | 24 × 150 × 65 | 3.0 MB |
| `brontosaurus-life.stl` | base | 0 | 28 × 150 × 73 | 2.4 MB |
| `carnotaurus-fossil.stl` | base | 0.5 | 33 × 151 × 52 | 3.0 MB |
| `carnotaurus-life.stl` | base | 0 | 45 × 150 × 66 | 3.0 MB |
| `ceratosaurus-life.stl` | base | 0 | 24 × 150 × 49 | 3.0 MB |
| `deinocheirus-life.stl` | base | 0 | 43 × 150 × 76 | 3.0 MB |
| `deinonychus-life.stl` | base | 0 | 33 × 149 × 85 | 3.0 MB |
| `dilophosaurus-life.stl` | base | 0 | 26 × 150 × 50 | 2.2 MB |
| `diplodocus-life.stl` | base | 0 | 26 × 150 × 40 | 2.8 MB |
| `euoplocephalus-life.stl` | base | 0 | 46 × 150 × 47 | 2.9 MB |
| `gallimimus-life.stl` | base | 0 | 31 × 150 × 78 | 2.9 MB |
| `iguanodon-life.stl` | base | 0 | 33 × 150 × 55 | 3.0 MB |
| `maiasaura-life.stl` | base | 0 | 31 × 150 × 52 | 3.0 MB |
| `minmi-life.stl` | base | 0 | 55 × 150 × 63 | 2.9 MB |
| `pachycephalosaurus-life.stl` | base | 0 | 44 × 150 × 75 | 3.0 MB |
| `parasaurolophus-life.stl` | base | 0 | 42 × 150 × 90 | 3.0 MB |
| `psittacosaurus-life.stl` | base | 0 | 73 × 150 × 80 | 3.0 MB |
| `pteranodon-life.stl` | stand | 0 | 149 × 60 × 54 | 3.0 MB |
| `regaliceratops-life.stl` | base | 0 | 41 × 150 × 67 | 3.0 MB |
| `spinosaurus-life.stl` | base | 0 | 37 × 150 × 72 | 3.0 MB |
| `stegosaurus-life.stl` | base | 0 | 41 × 150 × 67 | 3.0 MB |
| `styracosaurus-life.stl` | base | 0 | 47 × 150 × 73 | 2.9 MB |
| `suchomimus-life.stl` | base | 0 | 34 × 150 × 45 | 2.8 MB |
| `t-rex-fossil.stl` | base | 0.5 | 28 × 151 × 46 | 3.0 MB |
| `t-rex-life.stl` | base | 0 | 36 × 150 × 49 | 3.0 MB |
| `therizinosaurus-life.stl` | base | 0 | 51 × 150 × 110 | 3.0 MB |
| `triceratops-life.stl` | base | 0 | 52 × 150 × 61 | 3.0 MB |
| `utahraptor-life.stl` | base | 0 | 35 × 150 × 62 | 3.0 MB |
| `velociraptor-life.stl` | base | 0 | 25 × 150 × 53 | 3.0 MB |

The hundred procedural Creatures (see above) each have a `<id>-life.stl` on a base at 30k triangles (about 1.5 MB), rebuilt by the loop at the end of `make_all.sh`.

The skeleton remesh drops tiny bones that don't touch the rest (for example loose teeth); the skeleton stays one piece. CI gate 5 (`npm run check:print`, `scripts/lib/print-models.ts`) re-checks every file: binary STL, every edge shared by exactly two oppositely wound triangles, one shell, positive volume and 50–250 mm long. A real test print is HITL.
