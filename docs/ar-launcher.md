# AR launcher (Phase 7, #86–#92)

The "See it in your room" panel on a Creature page. It replaced the Phase 1 proof of concept (`docs/ar-proof-of-concept.md`, #37). This page records how the launcher decides what to show, the intro cards, the desktop QR code, failure handling, what model-viewer does with scale in each AR mode, the privacy review, and what still needs real devices. The device test matrix and its results are in `docs/ar-device-matrix.md`.

## Files

- `src/features/ar/ar-support.ts`: capability detection, Table-top scale, the model-viewer attributes and the size sentence. Pure functions, unit tested in `ar-support.test.ts`.
- `src/features/ar/ArLauncher.tsx`: the small part in the main bundle. It detects AR and renders the panel only where AR can open. On desktops it renders the QR handoff; on phones and tablets without AR, a short note.
- `src/features/ar/ArPanel.tsx`: the panel itself, in its own lazy chunk (about 7 kB). Tested in `ArLauncher.test.tsx`.
- `src/features/ar/ar-intro.ts` and `ArIntroCard.tsx`: the safe-play and hint cards (#88), shared by the panel and AR settings (`src/features/settings/ArSettings.tsx`, tested in `ArSettings.test.tsx`).
- `src/features/ar/ArQrHandoff.tsx` and `qr.ts`: the desktop QR code (#89), in its own lazy chunk with `uqr` (tested in `qr.test.ts` and `ArLauncher.test.tsx`).
- `src/features/ar/ar-privacy.test.ts` and `ar-optional.test.ts`: the automated privacy review and the "AR is optional" check (#90).
- `src/features/ar/ar-viewer.ts`: the only module that imports `@google/model-viewer`. It is reached only through `import('./ar-viewer')`, so it and model-viewer share one lazy chunk (`ar-viewer-*.js`, about 431 kB, 140 kB gzipped).
- `tests/e2e/ar.spec.ts`: the desktop QR code (with no network request), Android buttons, the intro cards, and nothing downloaded early.

## What the child sees

1. The panel says how big the Creature is ("T. rex is about 12 m long, as long as 3 cars.") and, when Table-top size is offered, how big that is ("Table-top size makes T. rex about 60 cm long, small enough for a table."), then the one-line safety reminder.
2. A big **Life-size** button and a **Table-top size** button. When a Creature has both Life and Fossil AR models (T. rex), there is a "Life view" group and a "Fossil view" group, each with its own buttons.
3. A photo hint for this device (AR11, below).
4. **The first time on this device**, a tap shows the intro cards first (#88, below). After that, one tap opens AR. If model-viewer wasn't ready in time, the first tap gets it ready and an "Open T. rex in your room" button opens AR on the second tap.
5. After AR opens, a "Didn't open, or want another go? Tap here." button stays, so a second tap always works.
6. If AR fails or can't open, the child is taken back to the 3D viewer with a friendly message (#90, below).

On a **desktop** the panel becomes "Scan to see it in your room" with a QR code (#89). On a **phone or tablet that can't open AR** (for example Firefox on Android, or the Google app on iPhone), there is one line instead: "AR can't open in this browser, but you can still spin T. rex round in the 3D viewer above. A grown-up can try Safari on an iPhone or iPad, or Chrome on an Android phone." A QR code there would be no use: the child is already holding the device.

## Intro cards: safe play and Dino the guide's hint (#88, AR10, AR15)

- Before the first AR launch on a device, tapping Life-size or Table-top size shows the **safe-play card** ("Play safe: Ask a grown-up, check the space around you, and don't walk backwards."), then **Next** shows the **hint card** with the mascot, Dino the guide 🦕 ("Point your camera at the floor and move slowly."). They are laid out like Dino the guide's suggestion in the Mini quiz.
- Each card is read aloud by `speak()` inside the tap that shows it (browsers allow speech from a gesture), with the grown-up's chosen voice and speed. Only on-device voices are used (ADR 0004); with no voice `speak()` says nothing, and each card also has a **Read aloud** button (disabled with an explanation when there is no voice). A global mute (#93) is respected inside `speak()`.
- The hint card's button, "I'm ready: open T. rex", records `settings.arIntroSeen = true` and calls `activateAR()` **inside that tap**, so the user-gesture rule still holds. model-viewer is made ready while the cards are on screen, so this is normally the only tap needed; if it isn't ready, the usual "Open" button appears (two-tap rule below).
- **Not now** closes the cards without recording anything, so they show again next time.
- Focus moves to each card's heading as it appears.
- **Settings → See it in your room (AR)** (behind the Parent gate) shows both cards with Read aloud, so a grown-up can go through them with the child, and has a "Show the cards again before the next AR launch" button that sets `arIntroSeen` back to false. The flag is the only AR field in saved state (v7).

## Desktop QR-code handoff (#89, AR5, §8.10.6)

- Where no AR route is found and the device isn't a phone or tablet (`isHandheld()` in `ar-support.ts`), ArLauncher lazily loads `ArQrHandoff` (its own chunk, with `uqr`, about 12 kB). The main bundle doesn't grow, and AR devices never download it.
- The **Scan to see it in your room** button shows a QR code of `window.location.href`. The address is the Creature's own path, `/creatures/<id>` (ADR 0009), so scanning it opens the same Creature page on the phone, where the AR panel appears. QR codes made before ADR 0009 hold `/#/creatures/<id>`; the app turns those into the path when it starts, so they still work.
- The code is drawn as one SVG path from `uqr`'s `encode()` (error correction M, four-module quiet zone), always black on white so cameras can read it in dark mode and high contrast. It is made in the browser: the chunk is already loaded when the button appears, so pressing it makes **no network request** (checked in `tests/e2e/ar.spec.ts`). The code holds only the page address.
- Scanning it on a real phone is a device check (`docs/ar-device-matrix.md`, desktop QR row).

## Graceful failure and coming back (#90, AR16, AR18)

- AR counts as failed when model-viewer reports `ar-status: failed` (WebXR couldn't start, for example the camera was refused, or the Scene Viewer intent failed), when `activateAR()` rejects, or when the AR model fails to load (`error`). "Can't open" is when model-viewer says `canActivateAR` is false.
- Either way the panel says so kindly, speech stops, and the child is **taken back to the normal 3D viewer**: `returnToViewer()` scrolls `[data-testid="viewer-stage"]` into view and focuses it, and a notice at the bottom of the screen ("AR didn't start this time. That's OK: T. rex is here in the 3D viewer.") can be seen from there and closed with **OK**. The panel also keeps a "Back to the 3D viewer" button.
- Quick Look and Scene Viewer are separate system apps. Closing them returns to the browser tab. What they let a child reach (share sheets, links) can only be checked on devices (`docs/ar-device-matrix.md`).
- **AR is optional (AR18).** `ar-optional.test.ts` checks that no Badge rule or Badge text is about AR, that only the Creature page and AR settings import the AR code (so rewards, Badges, games, quizzes and progress can't depend on it), and that `arIntroSeen` is used only by AR code, AR settings and saved state.

## Grounding, photos and animation (#91, AR8, AR11, AR13)

- **Grounding.** Every launch uses `ar-placement="floor"`, `shadow-intensity="1"` and `shadow-softness="1"` (the softest, a contact shadow rather than a hard outline; it is model-viewer's default, set on purpose so it doesn't change with a library update). model-viewer draws this shadow in WebXR. Scene Viewer and Quick Look ignore these attributes and draw their own soft floor shadow. The AR GLBs have their feet on y = 0 (gate 3), so the shadow touches the feet. How it looks is a device check.
- **Photos.** The site never takes photos. The panel says how to take one with the platform's own controls (`photoHint()`): on iPhone and iPad, "tap the round white button at the bottom of the AR screen" (Quick Look's shutter; holding it records a video); on Android, "press your device's screenshot buttons (power and volume down together on most phones)". Both say "Photos go to your own photo gallery. Dinoverse never sees or keeps them."
- **Animation (stretch).** Launches have `autoplay`, so model-viewer plays a model's first animation in WebXR where the model has one. **No AR GLB has an animation today** (gate 3 prints `0 animation(s)` for all 12), so nothing moves yet. When animated models arrive: WebXR plays them; Scene Viewer plays a GLB's animation by itself; the USDZ that model-viewer makes for Quick Look does not carry animations (three's `USDZExporter` writes geometry and materials only), so iPhone would need a hand-made USDZ, which only Life-size can use.

## Capability detection (AR4)

Nothing here loads model-viewer. The checks copy the ones model-viewer 4.4 makes in `lib/constants.js` and `$selectARMode` (`lib/features/ar.js`), so a button we show is one model-viewer will agree to launch.

| Route | How we detect it | Honest limits |
|---|---|---|
| AR Quick Look | An iPhone or iPad (including iPadOS calling itself a Mac with a touch screen) where `<a rel="ar">` is supported, or Chrome, Edge, Firefox or DuckDuckGo on iOS. Not the Google app (GSA), which model-viewer also rules out. Macs are left out: they report `rel="ar"` but only show a 3D preview. | None known. |
| WebXR | `navigator.xr.isSessionSupported('immersive-ar')` and `XRSession.prototype.requestHitTestSource`. Checked asynchronously; the panel first renders with the synchronous answer and adds Table-top size when WebXR is confirmed. | Chrome only says yes where ARCore is available, so this is a reliable signal. |
| Scene Viewer | An Android user agent, except Firefox and the Quest browser. | Scene Viewer needs Google Play Services for AR (ARCore), which a page **cannot** detect. This is a best effort: on an Android device without ARCore, Scene Viewer shows its 3D view instead of AR, or the intent fails, model-viewer reports `failed` and the panel says "AR didn't start this time". |

Where none of these match, the panel is hidden: desktops get the QR handoff and phones or tablets get a one-line note (above). If model-viewer later disagrees (`canActivateAR` is false), the panel says "This device can't open AR, but you can still spin T. rex round in the 3D viewer above."

## Lazy loading and the two-tap rule

- model-viewer is downloaded when the panel comes within 200 px of the screen (an `IntersectionObserver`), or on the first tap where that isn't available. It is never in the main bundle.
- No AR model is downloaded until a button is tapped. Each launch has its own `<model-viewer>` made ahead of time with `loading="lazy"` and `reveal="manual"`. With those two, model-viewer never fetches the model by itself (`$shouldAttemptPreload` in `lib/features/loading.js`); it fetches it when `activateAR()` runs.
- So, on supported devices, AR opens in **one tap** once the panel has been seen, and in **two** otherwise.
- `activateAR()` is called inside the tap, because Quick Look and Scene Viewer must be opened from a user gesture. For Quick Look and WebXR, model-viewer downloads the model after the tap and then opens AR. Whether the gesture survives that download on a slow connection is a device check (below). If it doesn't, the "tap here" button opens AR at once, because the model is then already loaded.
- The waiting elements stay rendered (1 px, clipped, not `display: none`), because model-viewer measures its own overlay when WebXR starts. The one being launched becomes a small preview.

Build sizes, main entry chunk (`dist/assets/index-*.js`): before #86/#87 510.08 kB (157.34 kB gzipped), after 509.66 kB (157.38 kB gzipped). The panel is a separate chunk that desktops never download, and the QR code is a separate chunk that AR devices never download After #88–#91: main entry 532.07 kB (163.83 kB gzipped), up 3.1 kB (1.1 kB gzipped) from 528.94 kB, for the intro cards in AR settings, the phone note and the shared card text; the panel chunk is 7.05 kB (2.78 kB gzipped), and the QR chunk with `uqr` is 11.88 kB (4.63 kB gzipped), downloaded only by desktops.

## Scale in each AR mode (from model-viewer 4.4.0 source)

The launcher sets model-viewer's `scale` attribute (`"s s s"`). `scale` is a scene-graph attribute (`lib/features/scene-graph.js`): `ModelScene.applyTransform()` sets it on each loaded model's `scale`. What happens next depends on the mode:

- **WebXR** (`lib/three-components/ARRenderer.js`): the presented scene is the same three.js scene, so the model keeps its `scale`. On phones (screen-space mode) the pivot starts at 1, so the model opens at authored size × `scale`. Pinch scaling multiplies that and snaps back to 1 near 100%. **Table-top works.**
- **Quick Look, USDZ made on the device** (`prepareUSDZ()` in `lib/features/ar.js`): the loaded models are moved into a group and exported with three's `USDZExporter`, which writes each object's local matrix (`xformOp:transform`). The model's matrix includes `scale`, so **the USDZ includes the scale and Table-top works.**
- **Quick Look, hand-made `ios-src`**: Quick Look opens that file as it is, so `scale` can't reach it. The launcher only uses a hand-made `usdz` for Life-size; Table-top size uses the USDZ made on the device. No Creature has a hand-made USDZ yet.
- **Scene Viewer** (`$openSceneViewer()`): the intent carries only the GLB's address, `mode=ar_preferred`, `disable_occlusion`, `resizable=false` when `ar-scale="fixed"`, and vertical placement for wall mode. **No scale is passed**, so Scene Viewer always opens at the GLB's authored size, life size. A scaled copy can't be handed over either: Scene Viewer can't read the `blob:` URLs a page makes (model-viewer's own comment says so).

**Decision:** Table-top size uses `ar-modes="webxr quick-look"`. Life-size keeps `"webxr scene-viewer quick-look"`. On an Android device where only Scene Viewer is available, the Table-top button is not shown (the child can still pinch Life-size smaller in Scene Viewer). This keeps the promise honest: every Table-top button opens a Creature about 60 cm long.

## Pinch-to-resize vs measurable Life-size (AR6, AR7, AR9)

`ar-scale` controls pinch-to-resize in every mode:

| Mode | `ar-scale="fixed"` | `ar-scale="auto"` (our choice) |
|---|---|---|
| WebXR | `canScale = false`, pinch does nothing | Pinch resizes; snaps back to 100% near it |
| Quick Look | `#allowsContentScaling=0` on the USDZ URL | Pinch resizes; Quick Look shows the % and snaps to 100% |
| Scene Viewer | `resizable=false` in the intent | Pinch resizes (`resizable` left at its default) |

**Decision:** `ar-scale="auto"`. Every mode still **opens** at 100% of authored size × `scale` (model-viewer's WebXR never auto-fits on phones, and Quick Look and Scene Viewer open files at their authored size; HITL step 5 confirms this), so Life-size opens at the real length and can be measured before anyone pinches, and the platform's own move, rotate and scale gestures all work (AR9). The PRD allows this: "exact in-session scaling controls depend on the platform" (AR7). The Phase 1 proof of concept used `"fixed"`, which turned pinch off everywhere.

## Table-top scale (AR7)

`tableTopScale(model, lengthM)` is `min(1, 0.6 / lengthM)` unless the AR entry sets `tableTopScale`. A Creature already 60 cm long or less gets no Table-top button, because it would be the same size.

`npm run check:ar-scale` now also prints each AR model's Table-top length (measured GLB length × scale), and `scripts/gates.test.ts` checks every real AR model lands between 57 and 63 cm. All 12 are 60 cm today (T. rex: scale 0.0488 × 12.30 m).

## AR files for the whole Hero set (#92, AR6, §8.10.5)

Every Hero set Creature (tagged `hero`) and the Allosaurus has a Life AR GLB in `public/models/ar/`, and T. rex also has a Fossil one: 12 files. (The Triceratops Fossil AR file was removed in #109, because its source model is tagged NoAI.) Gate 3 (`npm run check:ar-scale`, run in CI by `npm run check:gates`, and `scripts/gates.test.ts`) now checks, as well as length within ±5% and feet on y = 0:

- every Creature tagged `hero` has an `ar.life` model;
- each AR file is under **5 MB** (the PRD's target; the hard ceiling near 10 MB is never needed);
- each has at most **100k triangles**. 50k–100k is the PRD's phone target, not a minimum: small source models are kept whole rather than padded, so Pteranodon (13k), Triceratops (13k) and Velociraptor (33k) are fine with fewer;
- none uses an extension a platform viewer can't read: `KHR_draco_mesh_compression`, `EXT_meshopt_compression`, `KHR_meshopt_compression`, `KHR_texture_basisu`, `EXT_texture_webp`, `EXT_texture_avif` or `KHR_mesh_quantization`. The check reads `extensionsUsed` and `extensionsRequired` straight from the GLB's JSON.

Today (from `npm run check:ar-scale`):

| AR file | Size | Triangles | Animations | Extensions |
|---|---|---|---|---|
| ankylosaurus-life-ar.glb | 2.86 MB | 60,000 | 0 | none |
| brachiosaurus-life-ar.glb | 1.65 MB | 59,999 | 0 | none |
| diplodocus-life-ar.glb | 1.54 MB | 50,844 | 0 | none |
| parasaurolophus-life-ar.glb | 3.93 MB | 60,000 | 0 | none |
| pteranodon-life-ar.glb | 0.95 MB | 13,494 | 0 | none |
| spinosaurus-life-ar.glb | 2.55 MB | 60,000 | 0 | none |
| stegosaurus-life-ar.glb | 1.75 MB | 50,096 | 0 | none |
| triceratops-life-ar.glb | 1.11 MB | 12,560 | 0 | none |
| t-rex-life-ar.glb | 3.03 MB | 59,999 | 0 | none |
| t-rex-fossil-ar.glb | 3.70 MB | 79,996 | 0 | none |
| velociraptor-life-ar.glb | 3.86 MB | 33,080 | 0 | none |

The published size gate (`npm run check:size`) still passes with all of them.

## Privacy code review (#90, §8.10.6, AR11)

**Finding: Dinoverse never captures, stores or sends camera frames or photos.** Reviewed for #90 and checked on every test run by `src/features/ar/ar-privacy.test.ts`.

- **Who uses the camera.** Only the platform: AR Quick Look and Scene Viewer are system apps that the page hands a model address to (an `<a rel="ar">` link or an Android intent), and they never send anything back. In WebXR, Chrome shows the camera behind the page, but WebXR does not give the page camera pictures unless it asks for the `camera-access` feature. model-viewer 4.4 asks only for `hit-test`, `dom-overlay` and `light-estimation` (`ARRenderer.js`), and the test checks that line.
- **No camera APIs in our code.** No `getUserMedia`, `getDisplayMedia`, `navigator.mediaDevices`, `captureStream`, `ImageCapture`, `MediaRecorder`, `MediaStream`, `RTCPeerConnection`, `<video>` element or `camera-access` anywhere in `src/`. model-viewer's own `lib/` has none of the camera APIs either (its `createVideoTexture()` plays a video file as a texture, and we never call it).
- **Nothing is sent.** No `sendBeacon`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `FormData` or `fetch` with a method or body in `src/`, and every `fetch` loads one of the site's own files through `assetUrl()`. The AR launcher's only downloads are model-viewer (our own chunk) and the AR GLB (our own file); model-viewer's decoder addresses point at our own site (ADR 0004).
- **Nothing is stored.** The AR code has no `toDataURL`, `toBlob`, `drawImage`, `localStorage`, `indexedDB` or download links. Its only saved state is `settings.arIntroSeen`, a true/false flag.
- **Photos.** Taken with the platform's own shutter or screenshot buttons, they go to the device's photo library, which the page can't see.
- **Network tab.** `tests/e2e/ar.spec.ts` records every request while the desktop QR code is shown (none) and while the Android panel is shown (only our own files). A person can repeat this in the browser's network tab during a real AR session (`docs/ar-device-matrix.md`).

## Needs real devices (HITL)

See `docs/ar-device-matrix.md` for the full §8.10.7 matrix and results table. In short:

On a real iPhone (Safari), an iPad (Safari) and an Android phone with ARCore (Chrome), over the HTTPS site:

1. **Shown only where AR works.** The panel appears on each AR device, and not on a desktop browser or an Android phone without ARCore (note what happens there: Scene Viewer 3D view, a message, or nothing).
2. **Taps.** From a Creature page, scroll to the panel, wait a moment, tap Life-size: AR should open in one tap. Repeat on a fresh page load, tapping as fast as possible: AR should open in two taps at most. Repeat on a slow connection (or throttled) to see whether the first tap still opens AR after the model downloads.
3. **Routes.** Android with WebXR opens WebXR (camera view inside Chrome); Android without WebXR opens Scene Viewer; iPhone/iPad open Quick Look.
4. **Gestures.** In each viewer, move, rotate and pinch-resize work, and pinching near 100% snaps back.
5. **Life-size T. rex.** Without pinching, measure nose to tail with a tape or the iPhone Measure app: 11.7 m to 12.9 m (±5% of 12.3 m).
6. **Table-top T. rex.** Tap Table-top size (Life view, then Fossil view). Without pinching, measure: about 60 cm (57 cm to 63 cm). On iPhone, Quick Look's size label reads 100% here, because the scale is part of the USDZ made on the device. On an Android phone with only Scene Viewer, confirm the Table-top button is not shown.
7. **Fossil.** The Fossil view buttons open the T. rex skeleton. (Triceratops no longer has a Fossil view; see #109.)
8. **Coming back.** Closing AR returns to the Creature page, and the panel offers "Didn't open, or want another go?". From Quick Look and Scene Viewer, note whether a child can reach other apps or sites (share button, links) without a grown-up.
9. **Intro cards.** On a fresh device (or after "Show the cards again" in Settings), the safe-play card, then Dino the guide's hint card, are shown and read aloud, and the last button opens AR in that tap.
10. **Failure.** Refuse the camera when WebXR asks: the friendly notice shows and the 3D viewer is in view and focused.
11. **Grounding and photos.** The Creature stands on the floor with a soft shadow; the photo hint matches the platform's controls.
12. **Desktop QR.** Scan the code from a laptop: the same Creature page opens on the phone.
