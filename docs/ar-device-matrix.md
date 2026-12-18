# AR device test matrix (Phase 7, #92, PRD §8.10.7)

This is where real-device AR results are recorded. The launcher itself is described in `docs/ar-launcher.md`. Everything that can be checked without a device is automated (unit tests, gate 3 and `tests/e2e/ar.spec.ts`) and listed under "Checked without devices". The rest needs a person with the devices below, over the HTTPS site (GitHub Pages).

Until a row has been run, it says **Not run yet (HITL)**. The run is tracked in HITL #121 (with #116 for the Life-size and Table-top measurements); Allosaurus, added later in Phase 8, is also in HITL #122.

## Devices

The §8.10.7 matrix. Use the family's devices where HITL #112 has recorded them; otherwise the reference device is the target. Write the exact model, OS version and browser in the table when you run it.

| Row | Role | Reference device | Expected route | Device used (model, OS, browser) | Status |
|---|---|---|---|---|---|
| iPhone | AR Quick Look | iPhone 12 or newer, iOS 18+, Safari | Quick Look (USDZ made on the device) | | Not run yet (HITL) |
| iPad | AR Quick Look | iPad (9th generation) or newer, iPadOS 18+, Safari | Quick Look | | Not run yet (HITL) |
| Android phone | WebXR, or Scene Viewer | Mid-range phone with ARCore, Android 13+, Chrome | WebXR (Life-size and Table-top), Scene Viewer if WebXR is off | | Not run yet (HITL) |
| Android tablet (if available) | WebXR or Scene Viewer | Any ARCore tablet, Chrome | As for the Android phone | | Not run yet (HITL) |
| Low-spec Android | Minimum target, AR file limits | Samsung Galaxy Tab A9 (Helio G99, 4 GB), Android 14, Chrome | WebXR or Scene Viewer if ARCore is supported; otherwise the "can't open AR" note | | Not run yet (HITL) |
| Desktop | QR handoff and hiding | Laptop, Chrome, Edge, Firefox and Safari | No AR panel; "Scan to see it in your room" QR code | | Not run yet (HITL) |

## What to check on each AR device

For each Creature in the results table, on each AR device:

1. **Opens.** From the Creature page, the panel shows; Life-size opens AR in two taps or fewer (one once the panel has been seen). Note the route (Quick Look, Scene Viewer or WebXR).
2. **Grounded.** The Creature stands on the floor with a soft contact shadow, and doesn't float or sink.
3. **Size.** Without pinching, Life-size is the recorded length (±5%); Table-top size is about 60 cm (57–63 cm). Measure T. rex with a tape or the iPhone Measure app; for the others, a rough check is enough.
4. **Looks right.** Textures and colours look as in the 3D viewer. On iPhone and iPad this checks the USDZ made on the device; if it looks wrong, note it for a hand-made USDZ (`docs/usdz-exceptions.json`).
5. **Smooth.** Moving round it feels smooth. On the low-spec Android, note any stutter, long loading or a crash, and which file.
6. **Gestures.** Move, rotate and pinch-resize work.

Once per device:

7. **Intro cards.** On a fresh device (or after Settings → "Show the cards again before the next AR launch"), the safe-play card then Dino the guide's hint card show and are read aloud (if the device has a voice), and the last button opens AR in that tap.
8. **Coming back.** Closing Quick Look or Scene Viewer returns to the Dinoverse page. From the system viewer, note whether a child can reach other apps or sites (share button, links, "open in app") without a grown-up.
9. **Failure.** In WebXR, refuse the camera when asked: a friendly notice shows and the 3D viewer is in view and focused. Allow the camera again afterwards in the browser's site settings.
10. **Photos.** The photo hint matches the platform (Quick Look's round shutter button; Android screenshot buttons), and taking a photo puts it in the device's own gallery.
11. **Privacy.** With remote debugging (Safari Web Inspector or Chrome `chrome://inspect`), the network tab shows only Dinoverse's own files during an AR session: model-viewer's chunk and the AR GLB. Nothing is uploaded.
12. **Animation.** No AR model has an animation yet, so nothing should move. Note this as "n/a".

On the desktop:

13. The Creature page shows "Scan to see it in your room" and no Life-size buttons. Pressing it shows a QR code, and the network tab shows no request.
14. Scanning the code with the iPhone and the Android phone opens the same Creature page (its path, `/creatures/<id>`), where the AR panel appears.

## Results by Creature and route

One row per AR model. Write "OK" or what went wrong, with the size measured where relevant.

| Creature (AR file) | iPhone, Quick Look | iPad, Quick Look | Android phone, WebXR | Android phone, Scene Viewer | Android tablet | Low-spec Android | Desktop QR opens the page |
|---|---|---|---|---|---|---|---|
| T. rex (t-rex-life-ar.glb, 12.3 m) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |
| T. rex skeleton (t-rex-fossil-ar.glb, 12.3 m) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | n/a (same page) |
| Triceratops (triceratops-life-ar.glb, 9 m) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |
| Stegosaurus (stegosaurus-life-ar.glb, 9 m) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |
| Velociraptor (velociraptor-life-ar.glb, 1.8 m) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |
| Brachiosaurus (brachiosaurus-life-ar.glb, 22 m) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |
| Spinosaurus (spinosaurus-life-ar.glb, 14 m) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |
| Ankylosaurus (ankylosaurus-life-ar.glb, 8 m) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |
| Diplodocus (diplodocus-life-ar.glb, 26 m) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |
| Pteranodon (pteranodon-life-ar.glb, 2.6 m) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |
| Parasaurolophus (parasaurolophus-life-ar.glb, 9.5 m) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |
| Allosaurus (allosaurus-life-ar.glb, 8.5 m, Phase 8) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |

Table-top size is not offered where Scene Viewer is the only route (it ignores scale; see `docs/ar-launcher.md`), so the Scene Viewer column checks Life-size only.

## Once-per-device results

| Check | iPhone | iPad | Android phone | Android tablet | Low-spec Android | Desktop |
|---|---|---|---|---|---|---|
| Intro cards shown, read aloud, last tap opens AR (7) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | n/a |
| Closing the system viewer returns to Dinoverse; no way out to other apps or sites without a grown-up (8) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | n/a |
| Camera refused: friendly notice, back in the 3D viewer (9) | n/a (Quick Look asks the system, not the page) | n/a | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | n/a |
| Photo hint matches; photo lands in the gallery (10) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | n/a |
| Network tab: only Dinoverse's own files (11) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) | Not run yet (HITL) |
| No AR panel; QR code shown with no request (13) | n/a | n/a | n/a | n/a | n/a | Not run yet (HITL) |

## Checked without devices

These are automated and pass on every CI run, so the device run doesn't need to repeat them:

| What | How | Result |
|---|---|---|
| Every Hero set Creature has a Life AR GLB | Gate 3 (`npm run check:ar-scale`), `scripts/gates.test.ts` | 10 of 10, plus 2 Fossil models |
| Each AR GLB is within ±5% of `size.lengthM` | Gate 3 | All 12 at 0.0% |
| Feet on y = 0 | Gate 3 | All 12 |
| Table-top size is about 60 cm | `scripts/gates.test.ts` | All 12 at 60 cm |
| Under 5 MB per AR file | Gate 3 | Largest 3.93 MB (Parasaurolophus) |
| At most 100k triangles | Gate 3 | 12,560 to 79,996 |
| No Draco, Meshopt, KTX2/Basis, WebP, AVIF or quantization extensions | Gate 3 | No extensions at all in any AR file |
| Animations | Gate 3 prints the count | 0 in every AR file (AR13 has nothing to play yet) |
| Published size budget | `npm run check:size` | Passes |
| Panel hidden on desktops; Android shows Life-size buttons; no AR model downloaded early | `tests/e2e/ar.spec.ts`, `ArLauncher.test.tsx` | Passes |
| Desktop QR code holds the page address and makes no network request | `tests/e2e/ar.spec.ts`, `qr.test.ts`, `ArLauncher.test.tsx` | Passes |
| Intro cards shown once, read aloud, last tap calls `activateAR()` | `ArLauncher.test.tsx`, `ArSettings.test.tsx`, `tests/e2e/ar.spec.ts` | Passes |
| AR failure returns to the 3D viewer | `ArLauncher.test.tsx` | Passes |
| No camera capture or upload code; no Badge or reward needs AR | `ar-privacy.test.ts`, `ar-optional.test.ts` | Passes |
