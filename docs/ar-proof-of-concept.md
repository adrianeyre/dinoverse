# AR proof of concept (Phase 1, #37)

This proves the AR pipeline early, before the full launcher is built in Phase 7 (PRD §8.10, ADR 0002, ADR 0003). It records what was built, what has been checked in code, and what still needs real devices (HITL #113). Phase 7 issues (#86–#92) should read this first.

> **Superseded in Phase 7:** the proof-of-concept launcher has been replaced by the AR launcher (#86, #87). See `docs/ar-launcher.md`. The asset table and device notes below still apply.

## What was built

- **AR model:** `public/models/ar/t-rex-life-ar.glb`, the T. rex Life model authored in metres, 12.3 m long along +Z, feet on y = 0, origin at the ground under its centre. It passes CI gate 3 (`npm run check:ar-scale`): expected 12.3 m, measured 12.30 m (0.0%).
- **Launcher (since replaced by `src/features/ar/ArLauncher.tsx`, see `docs/ar-launcher.md`):** `ArProofOfConcept.tsx` added a "See it in your room" panel to any Creature page with an `ar.life` model. It shows only on devices that look AR-capable (`src/features/ar/ar-support.ts`): Safari on iPhone and iPad (`<a rel="ar">` is supported), or Android. Desktops never see it.
- **Two taps:** tap 1 ("Get T. rex ready for AR") loads `<model-viewer>` and the AR GLB and shows a small preview. Tap 2 ("Open T. rex in your room") calls `activateAR()`. That second tap matters: Quick Look and Scene Viewer must be opened from a user gesture, and the gesture from tap 1 is used up while the library and model download.
- **`<model-viewer>` is bundled, not from a CDN:** it is the `@google/model-viewer` npm package (4.4.x), imported with a dynamic `import()`, so Vite puts it in its own chunk (`model-viewer-*.js`, about 430 kB, 140 kB gzipped). It is downloaded only when tap 1 happens. Its `three` peer dependency is pinned to the app's own three.js with an npm `overrides` entry, so only one copy of three.js is installed.
- **No third-party requests:** model-viewer's Draco, KTX2, Meshopt and Lottie decoder locations default to Google's CDN. The launcher points them at our own site (`vendor/model-viewer/`) instead. AR files use no compression extensions, so no decoder is ever needed.
- **Attributes:** `ar`, `ar-modes="webxr scene-viewer quick-look"`, `ar-placement="floor"`, `ar-scale="fixed"` (life size, and pinch-to-resize is off, so the length can be measured; the Phase 7 launcher uses `"auto"` instead, see `docs/ar-launcher.md`), `shadow-intensity="1"`. There is no `ios-src`, so model-viewer generates the USDZ on the iPhone from the GLB (ADR 0002).
- **Failure:** if the library fails to load, the model fails, `canActivateAR` is false or AR reports `failed`, the panel says so kindly and the normal 3D viewer is still there. Phase 7 (#90) turned this into the full graceful-failure flow: the child is taken back to the 3D viewer (see `docs/ar-launcher.md`).

## AR files checked in code

All AR GLBs use **no glTF extensions** (no Draco, Meshopt or KTX2), because some platform viewers can't read them (§8.10.5). Textures are plain JPEG/PNG.

| File | Size | Triangles | Textures |
|---|---|---|---|
| t-rex-life-ar.glb | 3.03 MB | 60,000 | 4 (up to 1024²) |
| t-rex-fossil-ar.glb | 3.70 MB | 80,000 | 1 (1024²) |
| triceratops-life-ar.glb | 1.11 MB | 12,560 | 3 |
| stegosaurus-life-ar.glb | 1.75 MB | 50,096 | 3 |
| velociraptor-life-ar.glb | 3.86 MB | 33,080 | 9 |
| brachiosaurus-life-ar.glb | 1.65 MB | 59,999 | 1 |
| spinosaurus-life-ar.glb | 2.55 MB | 60,000 | 6 |
| ankylosaurus-life-ar.glb | 2.86 MB | 60,000 | 7 |
| diplodocus-life-ar.glb | 1.54 MB | 50,844 | 3 |
| pteranodon-life-ar.glb | 0.95 MB | 13,494 | 3 |
| parasaurolophus-life-ar.glb | 3.93 MB | 60,000 | 2 |

Every file is under the 5 MB target and the 10 MB ceiling, and within 50–100k triangles or fewer.

## Findings so far

- **Worked in code:** the scale gate, a single bundled model-viewer chunk that loads only on tap, no CDN requests, and the button hidden on desktop. Unit tests cover the platform check and the life-size attributes (`src/features/ar/ar-support.test.ts`).
- **File size limits hit:** none yet. The largest AR file is 3.93 MB. Quick Look has to convert the GLB to USDZ in memory, so the iPhone result in #113 is the real test of the 5 MB target.
- **Compression that failed:** none tried. AR files are deliberately uncompressed (no Draco/Meshopt/KTX2), because Scene Viewer and the USDZ export can't be relied on to read them. Phase 7 can test Meshopt on Android only if files grow.
- **Things to watch on devices:**
  - Velociraptor uses alpha cut-out feather cards. USDZ export may render them with hard or black edges.
  - The T. rex Life model has PNG textures with alpha. Check that Quick Look shows them correctly.
  - WebXR needs HTTPS. Testing over the LAN (`npm run preview -- --host`) may fall back to Scene Viewer on Android, which is fine for this proof of concept.
  - Scene Viewer downloads the GLB itself, so the URL must be reachable from the phone.

## Device results (filled in by HITL #113)

| Device (from #112) | Route opened | Loads in | On the floor? | Measured length | Notes |
|---|---|---|---|---|---|
| iPhone: _to test_ | AR Quick Look | | | | |
| Android: _to test_ | Scene Viewer / WebXR | | | | |

Tolerance: within ±5% of 12.3 m (about 11.7 m to 12.9 m).
