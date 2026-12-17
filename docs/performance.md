# Performance measurements

Targets (PRD §12.4, issue #43): orbiting at 60 fps on a mid-range laptop and at least 30 fps on the minimum tablet; the home page interactive in under about 3 s on home broadband.

## How it works

- **Only the active model downloads.** The other view (Fossil or Life) is preloaded with `<link rel="prefetch">` once the first model has loaded and the browser is idle (`src/lib/performance.ts`).
- **Lighter LOD files** (`models.*.lod`) are used on phones and small touch tablets, devices with 4 or fewer CPU cores or 4 GB or less memory, Save-Data or slow connections, and once the quality fallback has triggered. The size lineup always uses LOD files.
- **Automatic quality fallback:** when the frame rate stays below 30 fps for three one-second windows in a row (after a two-second warm-up), the viewer drops the pixel ratio to 1, turns shadows off and switches to LOD files for the rest of the visit. The canvas exposes `data-fps` and `data-quality` for checks.
- **Save a picture without `preserveDrawingBuffer`.** Keeping the drawing buffer costs memory and speed on every frame, so the viewer leaves it off. The Save a picture button renders one fresh frame and copies it onto a 2D canvas in the same task, then saves that as a PNG (V14).
- **Animations only when asked for.** A model's animation clips (V11) are run by the scene's existing frame loop; nothing extra runs for models without clips, which is all of today's models.

## Frame rate (`npm run build && npm run measure:fps -- --headed`)

The script orbits the camera by dragging for 10 seconds and counts animation frames.

| Date | View | Device | Browser | Orbit frame rate | Quality |
|---|---|---|---|---|---|
| 2026-12-14 | Viewer, T. rex Life | MacBook Pro, Apple M5 Max, 36 GB | Chromium 1440×900, GPU | 56 fps | high |
| 2026-12-14 | Size lineup | MacBook Pro, Apple M5 Max, 36 GB | Chromium 1440×900, GPU | 60 fps | high |
| 2026-12-14 | Viewer, T. rex Life | same, software WebGL (SwiftShader) as a stand-in for weak hardware | Chromium, CPU only | 28 fps | **low** (fallback triggered) |
| 2026-12-14 | Size lineup | same, software WebGL (SwiftShader) | Chromium, CPU only | 45 fps | high |
| 2026-12-14 | Viewer, T. rex Life | same, CPU slowed 4× (`--cpu-throttle 4`) as a rough mid-range laptop stand-in | Chromium, GPU | 47 fps | **low** (fallback triggered) |
| 2026-12-14 | Size lineup | same, CPU slowed 4× | Chromium, GPU | 60 fps | high |

Notes:

- The laptop here is well above mid-range. The viewer's 56 fps reading includes the cost of Playwright sending mouse events; it is the floor, not the ceiling.
- The software-rendering run shows the fallback working: the viewer fell below 30 fps and switched itself to low quality.
- With the CPU slowed 4×, the viewer dipped below 30 fps for three seconds after loading (hotspot occlusion checks are CPU work), dropped to low quality and then orbited at 47 fps. CPU throttling does not slow the GPU, so this is only a rough guide.
- **Still to do:** measurements on the minimum tablet and a real mid-range laptop (#104).

### My Dino Park

My Dino Park (#79) is a plain 2D DOM scene, not WebGL: Creatures are positioned once with CSS and the only motion is an optional CSS idle sway (off with reduced motion), so it runs no JavaScript per frame. A unit test (`src/features/park/ParkPage.test.tsx`) checks that 8 Creatures render and move without asking for animation frames. With `?fps` in the address the park counts frames itself and the readout works there too; `npm run measure:fps` also measures it, dragging one Creature around a park of 8 (the script fills the park first).

### Volcano Maker

Volcano Maker (#132, ADR 0008) is the heaviest 3D scene, so it has two quality tiers. The canvas's `data-quality` and `data-triangles` attributes show which is in use.

| Tier | Mountain | Rock textures | Shadows | Bloom | Lava blobs / bombs / ash (most) |
|---|---|---|---|---|---|
| High | about 250,000 triangles | 2K | yes | yes | 1,400 / 160 / 420 |
| Low | about 60,000 triangles | 1K | no | no | 450 / 50 / 140 |

- **Low quality** is used straight away on light devices (the same check as the viewer's LOD files) and once the automatic fallback triggers (below 30 fps for three seconds).
- **The lava is one shader**, not a simulation: ribbons draped along channels traced downhill once when the mountain changes, so flowing lava costs almost nothing per frame.
- **Eruption particles are pooled and capped** per tier and eruption style, and reduced motion keeps only a still ash plume.
- **Nothing is rebuilt per frame.** The mountain, lava ribbons and setting props are rebuilt only when a setting changes, and the old GPU resources are freed straight away (`src/features/volcano/scene/resources.ts`).
- **Only Volcano Maker loads its code and assets.** Its page and 3D scene are separate lazy chunks, and its own assets (textures, setting props and sounds, about 6.3 MB) must stay under 15 MB. `npm run check:size` fails the build if either rule is broken.
- **Measure it** with `npm run measure:fps`, which includes the heaviest case: an explosive stratovolcano on an island at night (`/volcano?fps&type=stratovolcano&eruption=explosive&setting=island&time=night&erupt=1`). The real-device readings for the minimum tablet and a mid-range laptop are recorded by #144.

### Measuring on a tablet or another laptop

1. On the Mac, run `npm run dev -- --host` and note the network address it prints (for example `http://192.168.1.20:3225/`).
2. On the device, on the same Wi-Fi, open that address followed by `creatures/tyrannosaurus-rex?fps`, then `lineup?fps`, then `volcano?fps&erupt=1`, then `park?fps` (earn a few Stickers first, or import a saved state, and put 8 Creatures in the park).
3. Orbit with a finger for about 10 seconds (in the park, drag a Creature around instead). The readout in the corner shows the current frame rate, the lowest seen and the quality level (it says `low` if the automatic fallback switched on).
4. Add a row to the table above with the device name, browser, the frame rate and the quality. The test devices are in the PRD §8.10.7 table (#22). The minimum target is a budget Android tablet (reference: Samsung Galaxy Tab A9, Android 14, Chrome) until the family's own devices are recorded in #112. Add rows here when they are measured.

## Home page load (Lighthouse 12.8.2)

Run against `npm run preview` (`http://localhost:3225/`), Lighthouse's default simulated mobile with slow 4G throttling, which is stricter than home broadband.

| Date | Performance | Accessibility | Best practices | First contentful paint | Largest contentful paint | Time to interactive | Total blocking time | Layout shift |
|---|---|---|---|---|---|---|---|---|
| 2026-12-14 | 97 | 100 | 100 | 2.0 s | 2.1 s | **2.1 s** | 0 ms | 0 |

The home page never loads three.js (checked by the `smoke.spec.ts` end-to-end test).
