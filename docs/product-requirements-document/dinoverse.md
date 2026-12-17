# Dinoverse — Product Requirements Document

**Status:** Draft v3
**Owner:** Adi
**Date:** 14 December 2026 (v3 adds Volcano Maker; v1: 13 December 2026)
**Hosting:** GitHub Pages from the public `dinoverse` repo (static site, no backend)
**Stack:** TypeScript, React, Vite, react-three-fiber (Three.js), `<model-viewer>` for AR

**Related documents:** domain terms are defined in [`GLOSSARY.md`](../../GLOSSARY.md); architectural decisions are recorded in [`docs/architectural-decision-record/`](../architectural-decision-record/).

| ADR | Decision |
|---|---|
| [0001](../architectural-decision-record/0001-static-site-on-public-github-pages.md) | Static site on public GitHub Pages, all state in the browser |
| [0002](../architectural-decision-record/0002-models-in-repo-under-a-size-budget.md) | 3D models in the repo under a published-size budget; USDZ generated on device |
| [0003](../architectural-decision-record/0003-r3f-viewer-with-model-viewer-ar-launcher.md) | react-three-fiber viewer, `<model-viewer>` only as the AR launcher |
| [0004](../architectural-decision-record/0004-on-device-only-speech-and-no-third-party-requests.md) | On-device speech voices only, no third-party requests |
| [0007](../architectural-decision-record/0007-piper-read-aloud-voices-and-habitat-backdrops.md) | Piper read-aloud voices (six, British male default), and photographic habitat backdrops |
| [0005](../architectural-decision-record/0005-content-as-validated-json-with-ci-gates.md) | Content as validated JSON, enforced by CI gates |
| [0008](../architectural-decision-record/0008-procedural-volcano-maker-with-shader-lava.md) | Volcano Maker: procedural, seeded volcanoes with shader lava, saved as parameters |

---

## 1. Overview

Dinoverse is an interactive, kid-friendly website where a child can explore dinosaurs in realistic, high-resolution 3D. He can rotate, pan and zoom each dinosaur with the mouse (or touch), switch between a "Life" view and a "Fossil/Bones" view, read and hear facts, take quizzes, and play games. It is built as a family project for a 7-year-old, designed to grow with him, and hosted free on GitHub Pages.

## 2. Goals

1. Make dinosaurs exciting and explorable through beautiful, realistic 3D models.
2. Teach real facts in a playful, age-appropriate way (reading, maths, science, memory).
3. Be safe: no ads, no tracking, no accounts, no external links for the child.
4. Run entirely free: free models, free hosting, no paid services.
5. Be easy to extend: adding a Creature means adding a data entry and its model files.
6. Work well on a desktop with a mouse and on a tablet with touch.
7. Let him bring dinosaurs into the real world with augmented reality (AR) on a phone or tablet, at true size.

### Non-goals (for now)
- User accounts, logins or cloud sync.
- Multiplayer or social features.
- Monetisation of any kind.
- Covering every dinosaur species ever described (see scope in section 7).
- A native mobile app.

## 3. Audience

**Primary user:** a 7-year-old child who is a strong, confident reader and loves dinosaurs.
**Secondary user:** the parent, who sets up content, supervises, and may print materials.

Design implications:
- Large buttons, big text, plenty of icons and pictures. Text can be richer and more detailed than for a typical 7-year-old.
- Read-aloud is available for every piece of text. Its main jobs are pronouncing hard Latin names and accessibility, not reading support.
- Forgiving interactions: no harsh failure states, always a hint or retry.
- One **Level** setting (Easy / Expert), **defaulting to Expert**, so the content stretches him. Easy stays available, for example for younger visitors.

## 4. Guiding principles

- **Wonder first:** the 3D viewer is the star; everything else supports it.
- **Safe by design:** a static site with no data collection.
- **Scientifically honest:** distinguish confirmed facts from reconstructions and guesses (for example, roars and colours are speculative, and the site says so). Prefer scientifically current reconstructions (feathers, modern posture) where a good free model exists. Otherwise show an Honesty label such as "Older reconstruction". There is no classic/modern toggle, because it would double the number of models.
- **Progressive:** useful from the first dinosaur, richer as content grows.
- **Fast:** models load only when needed; the site stays smooth on modest hardware.

## 5. Name and branding

- **Name:** Dinoverse
- **Repo:** `dinoverse`, **public** (free Pages and Actions require a public repo; see ADR 0001)
- **URL:** `https://dinoverse.adrianeyre.co.uk` (a custom domain on GitHub Pages, set by `public/CNAME`)
- **Tone:** friendly, curious, adventurous; a little silly but never babyish.
- **Mascot / guide:** a small cartoon dinosaur character (original design, no copyrighted characters) who gives hints, celebrates wins and reads facts aloud.
- **Personal touch (optional):** a setting, behind the Parent gate, to enter the child's name so the home screen greets him, for example "Welcome, Explorer [Name]!". The name is stored only in the browser and **never committed to the public repo** (including in this PRD).

## 6. Core user journey

1. Child opens Dinoverse and sees the home world (a map of prehistoric regions).
2. He picks a Creature (from the map, a list, or "Dino of the Day").
3. The 3D viewer opens; he spins, zooms and toggles Life / Fossil views.
4. He reads or listens to facts, hears the name pronounced, and compares size.
5. He plays a quiz or game, earns stickers, badges and rank progress.
6. He returns to the world and sees his collection and progress grow.

---

## 7. Scope and phasing

Everything requested is included, organised into phases so a working product exists early.

| Phase | Theme | Outcome |
|---|---|---|
| **0** | Foundations | Public repo, build, deploy pipeline with CI gates, design tokens |
| **1** | One perfect dinosaur | T. rex with full viewer, facts, quiz, read-aloud, plus an AR proof-of-concept |
| **2** | Core roster | 10 "hero" dinosaurs, browse, search, filters |
| **3** | Learning and quizzes | Full quiz system, Easy / Expert Levels, progress |
| **4** | Games | Fossil dig, build-a-dino, matching, sorting and more |
| **5** | World and collection | Map, timeline, badges, ranks, park builder |
| **6** | Creative and print | Design-your-own, journal, printables |
| **6b** | Volcano Maker | Make, erupt, name and save your own high-quality 3D Volcano |
| **7** | Augmented reality | Full AR: place, scale, walk around and photograph dinosaurs in the room |
| **7b** | Sound and polish | Roars, ambience, screenshots, accessibility pass |
| **8** | Roster growth | 20-30+ dinosaurs and ongoing additions |

**Roster scope:** start with about 10 hero dinosaurs, grow to 20-30 popular ones, then add more over time. "Every dinosaur" is a long-term aspiration, not a launch requirement; the data-driven design means the roster can grow indefinitely.

Every roster entry is a **Creature**. Only Creatures whose group is "dinosaur" are called Dinosaurs (see `GLOSSARY.md`).

**Suggested launch roster (Hero set):** Tyrannosaurus rex, Triceratops, Stegosaurus, Velociraptor, Brachiosaurus, Spinosaurus, Ankylosaurus, Diplodocus, Pteranodon (flying reptile, labelled accurately as not a dinosaur), Parasaurolophus.
**Kid-favourite extras:** Pachycephalosaurus, Allosaurus, Giganotosaurus, Carnotaurus, Plateosaurus, Protoceratops, Mosasaurus (marine reptile, labelled accurately).

---

## 8. Features

Priority key: **P0** must-have for its phase, **P1** should-have, **P2** nice-to-have.

### 8.1 3D viewer (Phase 1, core)

| ID | Requirement | Priority |
|---|---|---|
| V1 | Render glTF/GLB models in a full-screen or large panel using react-three-fiber | P0 |
| V2 | Orbit controls: left-drag to rotate/tilt, right-drag to pan, scroll wheel to zoom | P0 |
| V3 | Touch controls: one-finger rotate, two-finger pan and pinch zoom | P0 |
| V4 | Sensible zoom and pan limits so the model cannot be lost off-screen | P0 |
| V5 | "Reset view" button | P0 |
| V6 | Good lighting (environment map, soft shadows), a neutral or themed backdrop and ground | P0 |
| V7 | Loading indicator with progress while a model downloads | P0 |
| V8 | **Life / Fossil toggle** switching between fleshed-out and skeleton models | P0 |
| V9 | Optional crossfade or slider between Life and Fossil where models align well | P2 |
| V10 | Auto-rotate (turntable) mode, pausing when the user interacts | P1 |
| V11 | Animation playback (walk, idle) when the model includes animations | P2 |
| V12 | Hotspots: tappable markers on the model (teeth, claws, horns) showing a short fact | P1 |
| V13 | Fallback state if WebGL is unavailable (static image plus message) | P1 |
| V14 | Screenshot button to save an image of the current view | P2 |

### 8.2 Creature profiles and facts (Phase 1-2)

Each Creature page shows:
- Name, pronunciation (phonetic text plus audio), meaning of the name.
- Quick-fact cards: diet, period, length, height, weight, speed (estimated), where it lived.
- "Did you know?" fun facts (3-5 per Level).
- Size comparison shortcut and "Meet its neighbours" (Creatures from the same time and place).
- Honesty labels such as "Scientists think..." for uncertain details.

| ID | Requirement | Priority |
|---|---|---|
| F1 | Profile page per Creature driven by JSON data | P0 |
| F2 | Read-aloud button with a speed control, speaking in one of six Piper voices run on the device (ADR 0007). Where Piper cannot run, **only on-device voices (`localService === true`)**; remote voices are never used (ADR 0004) | P0 |
| F3 | Pronunciation helper: tap the name to hear it said slowly (pre-recorded audio where available, otherwise a local voice) | P0 |
| F4 | Facts written at both Levels ("Easy" and "Expert"), shown according to the Level setting (default Expert) | P1 |
| F5 | Search by name and filters (diet, period, size, flying/swimming/land) | P1 |
| F6 | Favourites list | P1 |
| F7 | Related dinosaurs ("similar to...") | P2 |

### 8.3 Size comparison (Phase 2)

- Place the dinosaur next to a human, a bus, a house, a football goal, and "A Child".
- Drag a slider or select reference objects; the scene rescales accurately.
- Multi-dinosaur side-by-side lineup sorted by length, height or weight.
- The reference objects are detailed, credited 3D models at their true size (a man, a child, a London double-decker bus, a brick house and a full-size goal), not blocks.
- Show or hide the Creature's habitat photo behind the comparison (the same switch as the 3D viewer's Habitat button).

| ID | Requirement | Priority |
|---|---|---|
| S1 | Single dinosaur versus reference object | P0 |
| S2 | Multi-dinosaur lineup | P1 |
| S3 | Adjustable "A Child" height (parent-set) | P2 |
| S4 | Show or hide the Creature's habitat in the size comparison | P2 |

### 8.4 Timeline and map (Phase 5)

- **Timeline:** scrub through the Triassic, Jurassic and Cretaceous; dinosaurs appear and disappear by period; the extinction event is shown simply and gently.
- **Map:** simple world/continent map showing where each dinosaur's fossils were found.
- Both double as navigation to Creature pages.

| ID | Requirement | Priority |
|---|---|---|
| T1 | Interactive timeline with period filter | P0 |
| T2 | Map of fossil locations | P1 |
| T3 | "Who lived at the same time?" view | P1 |
| T4 | Gentle, age-appropriate extinction explanation | P1 |

### 8.5 Quiz system (Phase 3)

| ID | Requirement | Priority |
|---|---|---|
| Q1 | Multiple-choice quizzes generated from dinosaur data and a hand-written question bank | P0 |
| Q2 | Picture-based questions (silhouette, footprint, body part) | P1 |
| Q3 | Question variants for both Levels (Easy / Expert), plus an optional adaptive mode that *suggests* a Level change but never switches it automatically | P1 |
| Q4 | Gentle feedback: "Not quite, have another go" with a hint; the correct answer is revealed after retries | P0 |
| Q5 | Per-Creature Mini quiz (3 questions) and mixed Big quiz | P0 |
| Q6 | Read-aloud for questions and answers | P0 |
| Q7 | Score, stars (1-3) and personal bests, saved locally | P1 |
| Q8 | Quiz rewards: finishing a Creature's Mini quiz earns its Sticker; quiz milestones unlock Badges | P1 |
| Q9 | Parent view of question bank (JSON) for easy editing | P2 |

### 8.6 Games (Phase 4)

| ID | Game | Description | Priority |
|---|---|---|---|
| G1 | **Fossil Dig** | Brush away dirt to uncover bones, then assemble the skeleton like a jigsaw | P0 |
| G2 | **Build a Dinosaur** | Drag the right bones into place on a skeleton | P1 |
| G3 | **Guess the Dino** | Silhouette, footprint, or (speculative) roar, then reveal | P1 |
| G4 | **Diet Sorting** | Drag dinosaurs into herbivore / carnivore / omnivore, with teeth as the clue | P1 |
| G5 | **Memory Match** | Pairs of dinosaurs and names or footprints | P1 |
| G6 | **Fact or Fib?** | Swipe true/false on fun statements | P1 |
| G7 | **Footprint Tracker** | Match tracks to the Creature that made them | P2 |
| G8 | **Dino Top Trumps** | Compare speed, weight, bite force and length head to head | P1 |
| G9 | **My Dino Park** | Place Creatures in a scene; herbivores and carnivores interact sensibly (keep Rex away from the Triceratops herd). Built in Phase 5 with the world and collection | P2 |

All games: touch-friendly, no time pressure by default, optional gentle timers at Expert Level, rewards on completion.

### 8.7 Collecting, progress and rewards (Phase 5)

| ID | Requirement | Priority |
|---|---|---|
| R1 | Sticker collection ("find them all"): exactly one Sticker per Creature, earned by meeting it and finishing its Mini quiz | P0 |
| R1b | Badges: achievements for milestones (quizzes completed, games won, streaks), defined in `badges.json` | P0 |
| R2 | Ranks earned by Badge count (Junior Digger, Fossil Hunter, Dino Detective, Professor Rex) | P1 |
| R3 | Palaeontologist Journal: Creatures met, Stickers, Badges, scores, Creations and Volcanoes | P1 |
| R4 | Dino of the Day plus a daily streak counter (forgiving: a missed day does not shame him) | P1 |
| R5 | Progress saved in localStorage as one versioned saved-state object; export/import that same versioned JSON as a file for backup or moving device, with migrations from older versions (ADR 0001) | P1 |
| R6 | Parent "reset progress" control | P1 |

### 8.8 Creative features (Phase 6)

| ID | Requirement | Priority |
|---|---|---|
| C1 | **Design Your Own Dinosaur:** mix heads, tails, colours and patterns, then name it | P1 |
| C2 | Colour a dinosaur (paint-by-part in the 3D viewer) | P2 |
| C3 | Save and view his creations in the journal | P1 |
| C4 | Printable colouring pages | P1 |
| C5 | Printable fact cards and a trading-card sheet | P1 |
| C6 | 3D-printable model downloads where licences allow | P2 |
| C7 | Print stylesheet so pages print cleanly | P1 |
| C8 | **Volcano Maker** (Phase 6b): make your own Volcano in high-quality 3D with flowing lava (section 8.8.1) | P1 |

#### 8.8.1 Volcano Maker (C8)

The child makes a **Volcano**: starts from a real **Volcano type**, changes it, watches it erupt, names it and saves it to the Journal. Reached from the Create area beside Design a Dinosaur, on its own route (`#/volcano`). How it is built: [ADR 0008](../architectural-decision-record/0008-procedural-volcano-maker-with-shader-lava.md).

| ID | Requirement | Priority |
|---|---|---|
| V-M1 | **Volcano types** as starting points: shield, stratovolcano, cinder cone, caldera, lava dome and fissure. Each has an Easy and an Expert fact and a real example (for example Mauna Loa, Mount Fuji), held in `src/data/volcano-types.json` and validated by CI. A "Did you know?" note links volcanoes to the Deccan Traps and the end of the dinosaurs | P0 |
| V-M2 | A **high-quality 3D volcano**, generated live from its parameters: PBR rock textures, ridges and gullies, orbit, pan and zoom like the Creature viewer | P0 |
| V-M3 | **Flowing lava** along downhill channels from each vent, cooling from bright yellow to dark crust, with a crater pool and a glow that lights the slopes | P0 |
| V-M4 | **Options**: shape (height, slope, crater size, number of vents); rock (basalt black, ash grey, red-brown, snow cap); lava (colour, how runny, how much); eruption style (gentle oozing, lava fountain, explosive with an ash cloud and lava bombs); setting (island in the sea, prehistoric jungle, desert, icy; day or night); a name. The child can push the options past what is realistic; fun lava colours carry an Honesty label | P0 |
| V-M5 | **Controls**: the volcano large on top, big tabs (Type, Shape, Rock, Lava, Eruption, Setting) with chunky sliders and buttons, a **Surprise me** button and an **Erupt!/Pause** button. Every control works by keyboard | P0 |
| V-M6 | **Save, edit, rename and delete** Volcanoes in the Journal, beside Creations (up to about 20). A saved Volcano is its parameters and a seed, and reopens exactly as it was | P0 |
| V-M7 | **Accessibility**: a live text description of the current Volcano for screen readers and Read-aloud; no camera shake or flashing; under reduced motion the lava flows slowly with no particle bursts; Pause always available | P0 |
| V-M8 | **No WebGL2**: the viewer's friendly message, with the six Volcano types and their facts still shown as cards | P1 |
| V-M9 | **Sound**: a rumble, bubbling lava and a boom for explosive eruptions, following mute and volume, each with a Credit | P2 |
| V-M10 | **Save a picture** of my Volcano, like the viewer's screenshot | P2 |
| V-M11 | **Volcanologist** Badge for saving a first Volcano | P2 |
| V-M12 | **Performance**: 60 fps on a mid-range laptop and at least 30 fps on the Galaxy Tab A9, with quality tiers from the performance modes; Volcano Maker's own assets within 15 MB; its code lazy-loaded on its route | P1 |

### 8.9 Sound and sensory (Phase 7b)

| ID | Requirement | Priority |
|---|---|---|
| A1 | Roars and footsteps, clearly labelled "scientists are not sure what it sounded like" | P1 |
| A2 | Ambient jungle/coastal soundscapes on the world map (mutable) | P2 |
| A3 | UI sound effects (taps, success chimes), mutable | P1 |
| A4 | Global mute and volume control, remembered across visits | P0 |
| A5 | Audio files kept small; all sounds CC0 or self-made | P0 |

### 8.10 Augmented reality (AR) (Phase 7, with an early proof-of-concept in Phase 1)

**Goal:** the child points a phone or tablet at the floor and a dinosaur appears in the real room. He can walk around it, see how big it really is (a T. rex in the living room), shrink it to table-top size, and take a photo.

AR is a committed feature, not a stretch goal. Because AR support varies by device and browser, it is built as a progressive enhancement: every dinosaur always works in the normal 3D viewer, and AR is offered wherever the device can do it.

#### 8.10.1 Experience flow

1. On a Creature page, a big "See it in your room" button appears (only on devices that support AR).
2. Tapping it shows a short, friendly hint card (read aloud, with the mascot): "Point your camera at the floor and move slowly."
3. The device finds the floor and the dinosaur appears. He can tap or drag to place it.
4. He walks around it, and can move, rotate and (where the platform allows) resize it with touch gestures.
5. He can choose **Life-size** or **Table-top size** before launching.
6. He can take a photo using the device's AR camera or screenshot controls.
7. Closing AR returns him to the Dinoverse page.

On a desktop, where AR is not possible, the button becomes "Scan to see it in your room" and shows a QR code that opens the same Creature page on a phone or tablet.

#### 8.10.2 Platform approach

| Platform | Route | Model format |
|---|---|---|
| Android (Chrome) | WebXR where available, otherwise Google Scene Viewer launched from the page | GLB |
| iPhone / iPad (Safari) | AR Quick Look (Apple's built-in viewer). Safari on iPhone does not generally offer WebXR, so Quick Look is the iOS route | USDZ, generated on the device by `<model-viewer>` from the AR GLB (hand-made USDZ only as a per-Creature exception; ADR 0002) |
| Desktop | No AR; QR code handoff to a phone or tablet | n/a |

Browser and OS support changes over time, so exact behaviour must be verified on real devices during Phase 1 and again in Phase 7.

#### 8.10.3 Requirements

| ID | Requirement | Priority |
|---|---|---|
| AR1 | "See it in your room" button on every Creature profile that has an AR-ready model | P0 |
| AR2 | Android: launch AR via WebXR or Scene Viewer | P0 |
| AR3 | iOS/iPadOS: launch AR Quick Look with a USDZ model generated on the device | P0 |
| AR4 | Capability detection: show the button only where AR can actually launch; otherwise hide it or show a friendly explanation | P0 |
| AR5 | Desktop QR-code handoff to the same Creature page (QR generated in the browser, nothing sent anywhere) | P1 |
| AR6 | **True-to-life scale by default:** AR models are authored in metres and a CI check confirms each AR GLB's length is within ±5% of the Creature's recorded `size.lengthM` (ADR 0005) | P0 |
| AR7 | Scale choice: separate **Life-size** and **Table-top size** launch buttons. Table-top scale is calculated so every Creature is about 60 cm long (`min(1, 0.6 / lengthM)`), with an optional per-Creature `tableTopScale` override. Exact in-session scaling controls depend on the platform | P1 |
| AR8 | Floor placement with a soft contact shadow so the dinosaur looks grounded | P1 |
| AR9 | Move, rotate and scale gestures (provided by the platform viewers) | P0 |
| AR10 | Onboarding hint card before first launch, read aloud, shown once and re-openable from settings | P1 |
| AR11 | Photo capture using the platform's own camera/screenshot controls; the site itself never stores photos | P1 |
| AR12 | Separate AR buttons for **Life** and **Fossil** models where both exist | P1 |
| AR13 | Play an idle or walk animation in AR where the model includes one and the platform supports it | P2 |
| AR14 | Size reference text on the page before launching: for example, "T. rex is about 12 m long, as long as 3 cars" | P1 |
| AR15 | Safe-play guidance card shown on first use: "Ask a grown-up, check the space around you, and don't walk backwards" | P0 |
| AR16 | Graceful failure: if AR fails or is denied (for example camera permission refused), show a friendly message and return to the normal 3D viewer | P0 |
| AR17 | AR works over HTTPS (GitHub Pages provides this) | P0 |
| AR18 | AR launcher is optional everywhere: no feature or reward requires AR | P0 |

A multi-Creature "AR Park" and an in-AR overlay (formerly AR19 and AR20) need a custom Android-only WebXR build. They have moved to section 19, Future ideas.

#### 8.10.4 Implementation notes

- **Library:** Google's `<model-viewer>` web component, bundled with the site (not loaded from a third-party CDN, in line with the privacy rules). It handles Scene Viewer, Quick Look and WebXR launching with little code.
- **Role in the app:** the main interactive viewer stays react-three-fiber. `<model-viewer>` is used only as the AR launcher and is lazy-loaded when an AR button is tapped. It is configured with `ar`, `ar-modes="webxr scene-viewer quick-look"`, `ar-placement="floor"`, `ar-scale` and `shadow-intensity`. With no `ios-src`, it generates USDZ for Quick Look from the GLB. Exact attribute behaviour to be verified against the current library version.
- **Alternative considered:** a custom WebXR experience with `@react-three/xr` allows richer in-AR UI, multiple Creatures and a Life/Fossil switch, but works only on Android and needs far more effort. Decision: ship `<model-viewer>` for reach (ADR 0003). AR Park ideas are listed in section 19.
- **Data:** each Creature entry gains an `ar` block (see below). `usdz` is optional and used only for a hand-made exception. `tableTopScale` is optional; by default it is calculated as `min(1, 0.6 / size.lengthM)`.
- **Scale check:** a script in CI compares each AR GLB's bounding-box length with `size.lengthM` and fails the build if they differ by more than ±5%.

```json
"ar": {
  "life": {
    "glb": "models/ar/t-rex-life-ar.glb"
  },
  "fossil": {
    "glb": "models/ar/t-rex-fossil-ar.glb",
    "tableTopScale": 0.04
  },
  "notes": "Ground contact at feet; origin at floor centre."
}
```

#### 8.10.5 AR asset requirements

- Separate **AR-optimised GLB files** per Creature (`*-ar.glb`), lighter than the desktop versions. USDZ is not committed (ADR 0002).
- Origin at the floor under the animal's centre, feet on y = 0, authored in metres, facing a consistent direction.
- Target under about 5 MB per AR file, with a hard ceiling near 10 MB, and roughly 50-100k triangles for phones. Platform viewers have their own size and format limits, to be verified on the lowest-spec target device.
- Some AR viewers do not support Draco, Meshopt or KTX2 compression, so AR files may need different compression from the desktop models. Test each viewer.
- USDZ is generated on iOS by `<model-viewer>` from the AR GLB, which halves AR storage. Where on-device conversion looks wrong on a real iPhone, a hand-made USDZ can be produced with free tools (Blender's USD export, or Apple's Reality Converter on a Mac) as a per-Creature exception.
- AR files are lazy-loaded only when the child taps the AR button.
- Licences must permit conversion and redistribution of derivative files; record this in `credits.json`.

#### 8.10.6 Privacy and safety

- The camera is used only by the operating system's AR viewer or the browser's WebXR session. The site never captures, stores or transmits camera frames or photos.
- The QR code is generated locally and contains only the page URL.
- Scene Viewer and Quick Look hand off to system apps, so the parent gate (P3) controls access to AR settings, and the hand-off is tested to make sure he can only return to Dinoverse.
- Safe-play guidance (AR15) is shown before first use.

#### 8.10.7 Testing and acceptance

Test matrix:
- A recent iPhone (Safari), an iPad (Safari), an Android phone (Chrome), an Android tablet if available, and a lower-spec Android device.
- Desktop browsers for the QR handoff and graceful hiding.

Test devices (decided in #22). The family's own phones and tablets are recorded by hand in HITL #112. Until then, the reference devices below stand in for them, and each family device replaces the reference row it is closest to. Performance budgets and AR file limits are judged against the **minimum** device.

| Role | Reference device (until the family's device is recorded) | OS | Browser | Family device (model, OS version, browser) |
|---|---|---|---|---|
| **Minimum target** (≥30 fps, AR file limits) | Samsung Galaxy Tab A9 (8.7", MediaTek Helio G99, 4 GB) | Android 14 | Chrome (current) | To record in HITL #112 |
| iPhone, AR Quick Look | iPhone 12 or newer (A14 or later) | iOS 18 or later | Safari | To record in HITL #112 |
| iPad, AR Quick Look | iPad (9th generation, A13) or newer | iPadOS 18 or later | Safari | To record in HITL #112 |
| Android phone, Scene Viewer / WebXR | A mid-range phone with ARCore (Google Play Services for AR) | Android 13 or later | Chrome (current) | To record in HITL #112 |
| Mid-range laptop (60 fps) | A laptop with integrated graphics from 2020 or later | Windows 11 or macOS 14 or later | Chrome, Edge, Firefox, Safari | To record in HITL #112 |

The minimum target is a budget Android tablet because it is the weakest device a family is likely to own: if Dinoverse is smooth there, it is smooth on the rest. AR testing needs one iOS and one Android device with AR support. If the family has no AR-capable Android device, the gap and the plan (borrow one, or use a device lab session) are noted in HITL #112, and the iOS route is tested first.

Acceptance criteria:
- On supported iPhone and Android devices, the child can launch AR from a Creature page in two taps and see the Creature on the floor.
- The T. rex at life-size matches its recorded length within the agreed tolerance when measured in AR.
- Table-top mode appears at the intended smaller scale.
- If AR is unsupported or denied, nothing breaks and he lands back in the normal viewer.
- No camera data or photos are stored or sent by the site.

### 8.11 Settings and parent area

| ID | Requirement | Priority |
|---|---|---|
| P1 | Child's name (browser-only), Level (Easy / Expert, default Expert), sound, read-aloud voice (British, American or Irish English, male or female; default British male) and speed | P0 |
| P2 | Reduced motion and high-contrast options | P1 |
| P3 | Simple Parent gate (for example a small maths question) before settings, personal details (name, "A Child" height), reset and outbound links | P1 |
| P4 | Credits and licences page (see section 10) | P0 |
| P5 | "About the science" page explaining reconstructions versus facts | P2 |

---

## 9. Content and data model

All content lives in version-controlled files. No database or CMS (ADR 0005).

### 9.1 Creature entry (JSON)

```json
{
  "id": "tyrannosaurus-rex",
  "name": "Tyrannosaurus rex",
  "nickname": "T. rex",
  "pronunciation": { "text": "ty-RAN-oh-SAW-rus REX", "audio": "audio/names/t-rex.mp3" },
  "meaning": "Tyrant lizard king",
  "group": "dinosaur",
  "diet": "carnivore",
  "period": "Late Cretaceous",
  "mya": { "from": 68, "to": 66 },
  "regions": ["North America"],
  "size": { "lengthM": 12.3, "heightM": 3.7, "weightKg": 8000 },
  "stats": { "speedKph": 25, "biteForce": 5, "armour": 1 },
  "facts": {
    "easy": ["Its teeth were as big as bananas."],
    "expert": ["Its bite force is estimated to be among the strongest of any land animal."]
  },
  "confidence": { "colour": "unknown", "sound": "speculative" },
  "image": { "file": "images/creatures/tyrannosaurus-rex.svg", "alt": "T. rex standing side-on", "credit": "creditId-789" },
  "models": {
    "life": { "file": "models/t-rex-life.glb", "credit": "creditId-123" },
    "fossil": { "file": "models/t-rex-fossil.glb", "credit": "creditId-456" },
    "aligned": true
  },
  "hotspots": [
    { "id": "teeth", "label": "Teeth", "view": "life", "position": [0.1, 1.2, 0.6], "fact": "Up to 60 teeth!" }
  ],
  "quiz": ["q-trex-001", "q-trex-002", "q-trex-003"],
  "tags": ["popular", "theropod"],
  "ar": { "life": { "glb": "models/ar/t-rex-life-ar.glb" } },
  "paint": {
    "materials": ["TrexColor_Brown2"],
    "parts": [
      { "id": "head", "label": "Head", "boxes": [{ "min": [-2, 0, 4.5], "max": [2, 5, 7] }] },
      { "id": "body", "label": "Body" }
    ]
  }
}
```

Figures in the sample are illustrative; every value must be checked against reputable sources (museum and academic sites) before publishing.

The schema in `src/data/schema.ts` is the source of truth and `npm run validate:content` enforces it. Besides the fields above: `image` is the static picture used for cards and the no-WebGL fallback (V13); each Hotspot has an `id` and an optional `view` (`life` or `fossil`, default both); `models.aligned` marks Life and Fossil models that share scale and pose well enough for the crossfade slider (V9); `ar` is optional (section 8.10.4); and `paint` is optional and turns on paint-by-part (C2). `paint.materials` names the Life model materials that can be painted (the skin, not eyes or teeth). `paint.parts` lists the paintable parts in order: a point in the model belongs to the first part whose `boxes` (axis-aligned, in model metres) contain it, and exactly one part has no boxes and takes everything else. Saved paintings store a colour per part id, so part ids should not change once released.

A model can also name a 3D-print file, `models.life.print` or `models.fossil.print` (for example `models/print/t-rex-life.stl`), for the 3D-printable downloads (C6). It is allowed only when the model's Credit has `"print3d": true`, which the schema accepts only for licences that allow changed copies to be shared (CC0 or CC BY).

### 9.2 Other data files
- `questions.json`: quiz bank (id, text, easy/expert variants, options, answer, hint, dinosaur tags, optional image).
- `credits.json`: per-model and per-asset attribution (title, author, source URL, licence, any modifications).
- `badges.json`: badge definitions and unlock rules.
- `periods.json` and `regions.json`: timeline and map data.
- A TypeScript schema (and validation script run in CI) ensures every entry is complete before it ships.

### 9.2b CI gates

Every build must pass all of these before Pages deploys (ADR 0005):
1. Content schema validation.
2. Every model, audio file and image has a Credit entry.
3. AR scale check: each AR GLB's length is within ±5% of `size.lengthM`.
4. Published size budget: warns at 700 MB and fails at 900 MB (ADR 0002).
5. 3D-print check (`npm run check:print`): every 3D-print file is a binary STL forming one solid, watertight, manifold shell with outward normals, 50–250 mm long (C6).

### 9.3 Content standards
- "Expert" text (the default) is aimed at a strong young reader: richer vocabulary and real scientific terms, each explained the first time it appears.
- "Easy" text uses short sentences and no jargon.
- Facts checked against at least two reputable sources; sources recorded in a content log.
- Non-dinosaurs (pterosaurs, marine reptiles) are labelled accurately, since children like to be corrected kindly.
- Be clear where science is uncertain (colour, sounds, feathers, behaviour).

---

## 10. 3D asset sourcing and licensing

Constraint: free, realistic, high resolution.

### 10.1 Sources
- **Sketchfab** (downloadable models filtered by CC0 / CC-BY); some creators publish consistent "accurate" series.
- **Smithsonian Open Access 3D** and other museum scans (real fossil specimens, ideal for the Fossil view).
- **CC0 packs** (Quaternius, Poly Pizza) for UI props and backgrounds where low-poly is acceptable.

### 10.2 Rules
1. Record licence, author and source URL for every asset in `credits.json` at the moment it is added.
2. Prefer CC0 and CC-BY. Treat CC-BY-NC as personal/non-commercial only and note the restriction.
3. Avoid models ripped from games or films (copyright risk) even if download is enabled.
4. Respect per-model flags such as NoAI.
5. Show attribution on the Credits page and in a small "Model by..." line on each profile.
6. Keep a note of any edits made to a model (decimation, re-posing, texture changes) and comply with licence requirements for derivative works.
7. Re-check the licence on each model page before release, since terms can change.

### 10.3 Asset pipeline
1. Download source model; convert to glTF/GLB (Blender).
2. Normalise: consistent scale, forward axis, origin at ground centre, and a consistent facing direction.
3. Decimate and bake textures to hit budgets (below).
4. Compress: Draco or Meshopt geometry compression, KTX2/Basis or WebP textures (gltf-transform CLI).
5. Test in the viewer and add to the Creature JSON.
5b. Produce the AR variant (a lighter GLB in metre scale with feet on the floor) and test on a real iPhone (on-device USDZ) and Android phone.
6. Add credit entry.

### 10.4 Budgets (guidelines)
- Target under about 5 MB per compressed model, with a hard ceiling near 10 MB for the hero models.
- Lazy-load only the active model; preload the next likely model when idle.
- Use level-of-detail (a lighter model on mobile or slow devices) where practical.
- AR variants have their own, tighter budgets (section 8.10.5).
- Total published site: warn at 700 MB, fail at 900 MB (GitHub Pages caps sites at about 1 GB). When the warning first fires, move heavy models to separate free hosting (ADR 0002).
- Keep total initial page load small; the 3D bundle loads only when a viewer opens.
- Volcano Maker: its own textures, props and sounds stay within 15 MB in total. Volcanoes are generated, not modelled, so they cost nothing per Volcano type (ADR 0008).

### 10.5 Life versus Fossil strategy
- Where matching pairs exist or can be found, link both.
- Where only one exists, hide the toggle or show a "no fossil view yet" friendly message.
- For hero dinosaurs, prioritise finding a museum skeleton scan or a skeletal model for the Fossil view.
- A blend slider (V9) is only offered when both models share scale and pose well enough to look right.

---

## 11. UX and design

### 11.1 Layout
- **Home:** the "Dinoverse" world map (regions to explore), plus quick links: Dino of the Day, Quizzes, Games, My Collection.
- **Browse:** grid of dinosaur cards with thumbnails; filters and search.
- **Dinosaur page:** large 3D viewer; facts panel below or beside it; quick buttons for Size, Quiz, Hear it.
- **Games hub, Journal, Timeline, Settings, Credits.**

### 11.2 Visual style
- Bright, warm, adventurous palette; rounded fonts that are easy to read (consider a dyslexia-friendly option).
- Large tap targets (minimum about 48px), clear focus states.
- Friendly animations that respect reduced-motion settings.
- Thumbnails generated from the 3D models (rendered at build time or captured once and committed).

### 11.3 Accessibility
- Keyboard-operable viewer (arrow keys to orbit, +/- to zoom) and visible focus.
- Alt text for images; captions or text alternatives for audio.
- Colour contrast meeting WCAG AA.
- Respect `prefers-reduced-motion` and offer a high-contrast mode.
- Screen-reader-friendly structure for facts and quizzes.

### 11.4 Responsiveness
- Desktop-first for mouse use, fully usable on tablets and phones.
- Performance modes: lower pixel ratio and shadows on weaker devices, with an automatic quality fallback.

---

## 12. Technical design

### 12.1 Stack
- **Language:** TypeScript (strict mode).
- **Framework:** React with Vite.
- **3D:** three.js via `@react-three/fiber`, with `@react-three/drei` helpers (OrbitControls, useGLTF, Environment, Html, Bounds, etc.).
- **Routing:** React Router with a **hash router**, so deep links and the AR QR handoff work on Pages without `404.html` workarounds.
- **State:** Zustand with `persist`, holding one versioned saved-state object in localStorage, with migrations on load (ADR 0001).
- **Styling:** CSS modules, with design tokens as CSS custom properties (which also makes the high-contrast theme easy).
- **Audio:** Web Audio / HTMLAudioElement; Web Speech API (`speechSynthesis`) for read-aloud, restricted to on-device voices (ADR 0004).
- **AR:** `<model-viewer>` (bundled and lazy-loaded) for Scene Viewer, Quick Look and WebXR (ADR 0003).
- **Testing:** Vitest and React Testing Library; Playwright for key end-to-end flows; a content validation script.
- **Tooling:** ESLint, Prettier, TypeScript project references as needed.

### 12.2 Suggested structure

```
dinoverse/
  public/
    models/          # compressed GLB files
    models/ar/       # AR-optimised GLB files (USDZ generated on device)
    audio/           # names, roars, ui sounds
    images/          # thumbnails, colouring pages
  src/
    app/             # routes, layout
    components/      # UI components
    features/
      viewer/        # 3D viewer, controls, hotspots
      dinosaurs/     # profile, browse, search
      quiz/
      games/         # one folder per game
      timeline/
      collection/    # badges, journal, rank
      creative/      # design-your-own, printables
      ar/            # AR launcher, QR handoff, hint cards, capability checks
      settings/
    data/            # JSON content plus TypeScript types and schema
    hooks/
    lib/             # speech, storage, audio helpers
    styles/
  scripts/           # model optimisation, content validation, thumbnail generation
  docs/              # PRD, ADRs, content log, credits notes
  GLOSSARY.md        # domain language
```

### 12.3 Hosting and deployment
- The repo is **public**: free GitHub accounts cannot publish Pages from a private repo, and public repos get free Actions minutes (ADR 0001).
- GitHub Pages via GitHub Actions: build on push to `main`, run the CI gates (section 9.2b), deploy to Pages.
- Set Vite `base` to the repo path; routing uses a hash router.
- Free-tier limits: Pages sites are capped at about 1 GB, with a soft bandwidth limit of about 100 GB a month. Models are committed as normal files (no Git LFS) under the size budget in section 10.4. When the 700 MB warning fires, heavy models move to separate free hosting such as GitHub Releases or Cloudflare R2, still meeting licence requirements (ADR 0002).

### 12.4 Performance requirements
- Interactive in under about 3 seconds on a typical home broadband connection for the home page (excluding model loads).
- 60 fps orbit on a mid-range laptop; at least 30 fps on a mid-range tablet.
- Models stream with a progress bar; viewer never blocks the page.
- Dispose of three.js resources when leaving a viewer to avoid memory leaks.

### 12.5 Browser support
- Current Chrome, Edge, Firefox and Safari (desktop and mobile). WebGL2 required, with a friendly fallback message.

---

## 13. Safety, privacy and compliance

- No accounts, analytics, trackers, cookies for tracking, or ads.
- Data stays in the browser's localStorage (name, progress, settings, creations). State this clearly on the Credits/About page.
- No external links in the child-facing area; any outbound link (credits, sources) sits behind the parent gate.
- No third-party embeds that load remote scripts (for example, do not embed live Sketchfab viewers if self-hosted models are used).
- Self-host all fonts, scripts and assets; no third-party CDN requests (ADR 0004).
- Read-aloud uses on-device speech voices only, because some browsers' remote voices send the text to a server (ADR 0004).
- No personal details (the child's name, family measurements) are committed to the public repo.
- Ensure content is age-appropriate, including a gentle approach to extinction.
- AR uses the device camera only through the system AR viewer; the site never stores or sends camera images or photos (section 8.10.6).
- Attribution and licensing compliance (section 10).

---

## 14. Success measures

Since there is no analytics, success is judged qualitatively:
- The child chooses to open it and keeps coming back.
- He can find a dinosaur, spin it, and toggle bones without help.
- He completes quizzes and unlocks badges, and asks for more dinosaurs.
- Technically: loads quickly, runs smoothly on the family's devices, passes accessibility checks, and deploys automatically.

---

## 15. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Free realistic models are patchy and inconsistent in style | Visual mismatch | Consistent lighting/backdrop, prefer one creator's series, start with hero set |
| Few matching Life/Fossil pairs | Toggle unavailable for some | Separate "Fossil" source (museum scans), hide toggle gracefully |
| Large model files hurt load times and repo size | Slow site, Pages 1 GB cap | Compression pipeline, budgets, lazy loading, USDZ generated on device, CI size gate (700 MB warn / 900 MB fail), then separate free hosting |
| Licence or attribution mistakes | Legal or ethical issue | Credits recorded at import, CI check that every model has a credit entry |
| Scope is very large | Project stalls | Strict phases; Phase 1 delivers a complete mini product |
| AR support differs by browser and device (especially iPhone, where Quick Look is the route) | AR unreliable or limited | Use platform viewers via `<model-viewer>`, capability detection, graceful fallback, early proof-of-concept in Phase 1 |
| AR files too heavy or in unsupported compression | AR fails to load | Separate AR-optimised files, strict budgets, test on a low-spec device |
| Wrong scale in AR | Misleads about size | Models authored in metres, CI scale check against recorded size |
| Camera and privacy worries | Parent trust | Camera used only by system viewer, nothing stored, clear explanation |
| Speech synthesis voice quality varies by device, and only on-device voices are allowed | Poor or missing read-aloud | Voice picker limited to local voices; pre-recorded audio for Creature names |
| Scientific inaccuracy | Teaches wrong facts | Source checking, confidence labels, content log |
| Build time (a lot of content) | Burnout | Involve the child in choosing priorities; small weekly milestones |

---

## 16. Milestones and acceptance criteria

**Phase 0 — Foundations**
- Public `dinoverse` repo created, Vite + React + TypeScript running, CSS-module design tokens, CI gates in place, CI deploys a placeholder to GitHub Pages.
- Acceptance: public URL shows the Dinoverse landing page.

**Phase 1 — One perfect dinosaur**
- T. rex with orbit/pan/zoom (mouse and touch), Life/Fossil toggle (or graceful single view), 3-5 facts, read-aloud, pronunciation, 3-question quiz, credits page.
- Acceptance: the child can spin the T. rex, switch views, hear facts and finish the quiz unaided.
- **AR proof-of-concept:** launch the T. rex in AR on a real iPhone and Android device, to prove the pipeline (AR GLB, on-device USDZ, scale check) early.

**Phase 2 — Core roster**
- 10 hero dinosaurs, browse grid, search and filters, size comparison, favourites.
- Acceptance: every hero dinosaur loads within budget with correct credits.

**Phase 3 — Learning**
- Full quiz engine, Easy / Expert Levels, scores, stars, local progress save.

**Phase 4 — Games**
- Fossil Dig, Build-a-Dino, Guess the Dino, Diet Sorting, Memory Match, Fact or Fib, Top Trumps, and Footprint Tracker (P2). My Dino Park (G9) is built in Phase 5.

**Phase 5 — World and collection**
- World map home, timeline, fossil map, badges, ranks, journal, Dino of the Day and streaks, My Dino Park.

**Phase 6 — Creative and print**
- Design Your Own Dinosaur, colouring pages, fact cards, print styles, optional 3D-print downloads.

**Phase 6b — Volcano Maker**
- Volcano Maker (C8, section 8.8.1): six Volcano types with facts, a generated high-quality 3D volcano, flowing lava, eruption styles, settings, Surprise me, save/edit in the Journal, sounds, a picture, the Volcanologist Badge.
- Acceptance: the child can pick a Volcano type, change it, make it erupt, name it, save it and reopen it unchanged from the Journal, unaided. It runs at 60 fps on a mid-range laptop and at least 30 fps on the Galaxy Tab A9, and passes the axe check.

**Phase 7 — Augmented reality**
- AR launcher on every AR-ready dinosaur, life-size and table-top modes, Life and Fossil AR buttons, QR handoff, onboarding and safety cards, graceful failure, AR variants for the roster, and the scale-check CI step.
- Acceptance: the criteria in section 8.10.7 pass on the test matrix.

**Phase 7b — Sound and polish**
- Roars/footsteps, ambient sound, screenshots, accessibility pass and general polish.

**Phase 8 — Growth**
- Expand to 20-30+ dinosaurs; content and asset pipeline documented for repeatable additions.

---

## 17. Open questions

None at the moment.

### 17.1 Resolved in v2

| Question | Decision |
|---|---|
| Child's name; configurable "A Child" height | Both are runtime settings behind the Parent gate, stored only in the browser, never in the public repo. "A Child" height stays configurable (S3, P2) |
| Art direction | Scientifically current where a good free model exists; otherwise an Honesty label. No toggle |
| Styling | CSS modules with CSS custom-property design tokens |
| Repository size | Models in the repo under a CI size budget; USDZ generated on device; separate hosting when the 700 MB warning fires (ADR 0002) |
| Pre-recorded narration | Only Creature name pronunciations (recorded by the parent or self-made); everything else uses on-device speech |
| Android-only AR Park | Not committed; moved to Future ideas (section 19) |
| Table-top scale | Calculated so each Creature is about 60 cm long (`min(1, 0.6 / lengthM)`), with an optional per-Creature override |
| Hosting on a private repo | Make the repo public as `dinoverse` (ADR 0001) |
| Minimum test devices (was open question 2) | A budget Android tablet (reference: Samsung Galaxy Tab A9, Android 14, Chrome) is the minimum target for ≥30 fps and AR file limits. See the device table in §8.10.7 (#22) |
| Devices at home for AR testing (was open question 3) | One iPhone or iPad (AR Quick Look) and one ARCore Android device (Scene Viewer or WebXR). The family's actual models are recorded in the §8.10.7 table; any gap is noted there with a plan (#22) |
| Is a 3D printer available for 3D-print downloads? (was open question 1) | Yes (answered by the parent on 2026-12-14). C6 is built: print-ready STL files sit behind the Parent gate on the 3D-printable models page, only for models whose Credit has `print3d: true` (#85) |

---

## 18. Appendix: starter checklist for each new Creature

- [ ] Source Life model and (if possible) Fossil model; licences confirmed and recorded.
- [ ] Models normalised, optimised and compressed; sizes within budget.
- [ ] Creature JSON entry complete and validated.
- [ ] Easy and Expert facts written and checked against two sources.
- [ ] Name pronunciation audio recorded (parent or self-made).
- [ ] Hotspots placed (optional).
- [ ] 3 quiz questions added.
- [ ] Thumbnail generated.
- [ ] AR GLB made, metres scale, feet on floor, within size budget.
- [ ] AR scale check passes (within ±5% of recorded length).
- [ ] AR tested on a real iPhone (on-device USDZ) and Android device.
- [ ] Credit entries added and visible on the Credits page.
- [ ] Tested on desktop and a touch device.
- [ ] Published-size CI gate still passes.

---

## 19. Future ideas (not committed)

- **AR Park:** place several Creatures together in AR. Needs a custom WebXR build with `@react-three/xr`, Android only (ADR 0003).
- **In-AR overlay:** live facts and a Life/Fossil switch inside AR. Same constraint.
- **Volcano in AR:** place your Volcano in the room. Needs a GLB exported from the generator (ADR 0008).
- **3D-print a Volcano:** export a watertight STL of your Volcano for the 3D printer.
- **Creation by the Volcano:** stand your designed dinosaur (Creation) next to your Volcano.
