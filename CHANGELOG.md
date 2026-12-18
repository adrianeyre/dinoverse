# Changelog

All notable changes to Dinoverse. The newest version comes first.

## [Unreleased]

### Added

- 69 more dinosaurs, making 200 in all, spread along the whole timeline from the Late Triassic to the end of the Cretaceous. The new ones fill the quiet stretches, such as Gnathovorax and Pisanosaurus near the start, Ohmdenosaurus and Tazoudasaurus in the Early Jurassic, Afrovenator and Jobaria in the Middle Jurassic, Hypselospinus and Leinkupal in the earliest Cretaceous, and Mapusaurus, Hungarosaurus, Gorgosaurus and Chasmosaurus later on. Each has a 3D model, AR file, facts, Hotspots, quiz questions, a colouring page, a footprint, sounds, its spoken name and a 3D-print file.
- A Creature gallery in the docs (`docs/guide/creatures.md`, linked from the README): every Creature's 3D picture with how to say its name, what it means, when and where it lived, its size, diet and facts, grouped by period. `npm run creatures-doc` rebuilds it from the content.
- Every dinosaur is now in every game. Fossil Dig and Build a Dinosaur draw a skeleton for all 200 (from the same body shape as the 3D model), and Build a Dinosaur has a search box to find one. Fact or Fib? has a fact and a fib about every Creature.
- Every page now has its own address, such as https://dinoverse.adrianeyre.co.uk/creatures/triceratops, so search engines can find each Creature, game and section, and links shared to social networks and messaging apps show that page's own title, description and picture. Each address has its own page in the sitemap, with structured data and breadcrumbs. Old links with `#/` in them still work.
- More icons for more devices: sharper favicons, home-screen icons for every iPhone and iPad and every Android screen density, Android themed (monochrome) icons, all four Windows tile sizes, and launch screens for current iPhones and iPads when Dinoverse is added to the home screen. Installed on Android or a computer, Dinoverse also offers quick shortcuts to Browse, Games, Quizzes and the Size lineup.
- The world maps on Home and "Where fossils were found" now show every country's border. Point at a country with a mouse or pen and a label names it and its continent, such as "Brazil, South America". Press Escape to hide the label. Tapping or clicking a country still chooses its continent.
- Volcano Maker: build your own volcano in 3D and watch it erupt. Start from one of six real kinds (shield, stratovolcano, cinder cone, caldera, lava dome or fissure), each with a fact and a real example, then change its height, slope, crater, vents, snow cap, rock, lava colour and how runny it is, its eruption (gentle ooze, lava fountain or explosive) and its setting (island, jungle, desert or icy, by day or night). Erupt!, Pause and Surprise me are in the toolbar, with rumbling, bubbling and booming sounds (shown as captions too), a tiny dinosaur for scale, and Save a picture. Name your volcano and save up to 20 in your Journal, where you can reopen, change or delete them. Saving your first one earns the new Volcanologist Badge. Open it from the home page, the Games page or the Journal.
- Skeleton explorer: a new page that shows the T. rex skeleton close up in a museum-style gallery, with a stone plinth, soft shadows and realistic lighting. All 20 labelled bones are named at once, from the cranium and dentary to the femur and chevrons, each with its everyday name (such as "Thigh bone") and a fact you can have read aloud. It uses a new, sharper copy of the skeleton. Open it from the home page or with the "Name the bones" button on a Creature's page.
- 20 new Creatures, each with a 3D model, AR file, facts, Hotspots, quiz questions, a colouring page, a footprint, sounds, its spoken name and a 3D-print file: Carnotaurus, Dilophosaurus, Ceratosaurus, Suchomimus, Baryonyx, Gallimimus, Utahraptor, Therizinosaurus, Deinonychus, Deinocheirus, Iguanodon, Pachycephalosaurus, Maiasaura, Psittacosaurus, Regaliceratops, Styracosaurus, Euoplocephalus, Brontosaurus, Amargasaurus and Minmi. Carnotaurus also has a Fossil view with labelled bones in the Skeleton explorer.
- More labels on the 3D models: 37 new Hotspots across the first eleven Creatures, such as eyes, feet, nostrils, beaks, skin and claws.
- Habitats in the 3D viewer: the Habitat button stands the Creature in a high-resolution photo of a place like the one it lived in (desert, dry scrubland, conifer forest, forest stream, lakes and rivers, or rocky coast). Press it again to go back to the plain backdrop.
- A Labels button in the 3D viewer hides or shows the labels on the model, such as "Horns", "Beak" and "Legs".
- A Show habitat button in Size view stands the Creature and the thing it is compared with in the Creature's habitat photo; Hide habitat goes back to the plain sandy ground. It is the same switch as the 3D viewer's Habitat button.
- Read-aloud speaks in a choice of six natural-sounding voices, the same as the learn site's: British, American or Irish English, male or female. British male is the default. Choose one in Settings. The voices run on your device, so the words never leave it.

- Meet the Creatures on Home: rows of Creature picture cards grouped into shelves such as Famous favourites, Gentle giants, Mighty meat-eaters and Small but speedy, each with scroll buttons and a See all link that opens Browse with the right filters. It replaces the long grid of every Creature; Browse all still lists them all.

### Changed

- The world maps on Home and "Where fossils were found" no longer have continent labels or markers on top of the map, so every country can be seen and pointed at. The continents are listed on the left instead, as tall as the map, each with its own colour, its name and its number of Creatures (under the map on phones). Each continent now has a clearly different colour. Point at a country and its continent lights up in the list; point at or tab to a name in the list and its continent stands out on the map.
- The welcome card on Home is now as wide as the rest of the page, with see-through smoked glass and white writing, the buttons on the right on wider screens, and a proper gap below it.
- Diet Sorting at Expert level deals 12 Creatures from the whole roster each game, instead of every Creature at once (200 cards would be far too many for one game).
- A friendlier, sunnier look. The home page now opens on a high-resolution rendered prehistoric valley: a lake with sauropods, hadrosaurs, a Triceratops and a Stegosaurus, pterosaurs overhead and a smoking volcano behind. On phones an upright version of the picture is used. Other pages show a soft strip of the same valley along the top. The header, welcome card, quick links and footer are frosted glass over the picture, Creature cards lift when you point at them, and there are new sky, berry and orange tints. Links shared to social networks show the valley too. High contrast mode and printing leave the picture out.
- The README is now a short front page with screenshots, a summary of what you can do and a quick start, and the full documentation lives in `docs/guide/`: a tour of every feature, getting started, architecture, search and icons, quality and CI, content and assets, and accessibility and privacy.
- An easier way to pick Creatures for the Size lineup. "Your lineup" shows the chosen Creatures as small picture cards next to the grown-up, each with a Remove button, plus Clear all and four quick lineups (Famous faces, Biggest giants, Tiny and mighty, Meat-eaters). Add Creatures has a search, a How big filter and a grid of pictures with a tick on the ones you have; on a big screen it sits beside the 3D view, and on a phone or tablet it opens as a pop-up. Sort by Length, Height or Weight with one switch. A lineup holds up to 8 Creatures, so they all fit on the stage, and links to a lineup still work.
- A tidier look on every page. Spacing now follows one set of rules, so titles sit with their details, rows of buttons line up, cards have even edges and nothing touches or leaves an empty gap. Buttons, filters and labels use one set of matching icons instead of emoji (emoji are still used as pictures, such as in the games). Creature cards show their kind and period on one line, the home page has a Printables link and its quick links fit two to a row on phones, and the games page shows each game's picture across the whole card. The rules are written down in a new style guide, `DESIGN.md`.
- Size view compares with "A Child" instead of "An Adult" (a typical seven-year-old, 1.2 m tall), and the Settings height for it is now "A Child" height, so you can use your own child's. A height set for "An Adult" is not carried over.
- Size view's grown-up, child, bus, house and football goal are now detailed, realistic 3D models instead of simple blocks: a man in a suit, a boy, a London double-decker bus (an AEC Regent III, 7.9 m long), a three-storey brick house (9 m tall) and a full-size goal with its net (7.32 m wide). Each is drawn at its true size and credited.

### Fixed

- Memory Match no longer jumps up and down when you turn a card over. The message above the board keeps one size, the cards turn over in place, and the whole board now fits on one screen on computers, tablets and phones (upright or sideways), with the cards as big as the screen allows.

## [0.2.0] - 2026-12-14

### Added

- A new look across the whole site: Baloo 2 headings, softer toy-like cards and buttons, a new Dinoverse logo, and a redesigned header and home page.
- A footer on every page with the website design credit (linking to the source on GitHub), the version (which opens this changelog), and the Privacy Policy, Terms and Conditions, Cookie Policy and Accessibility Statement, each in its own pop-up window. On larger screens it stays pinned to the bottom of the screen.
- Every page now has its own title, and moving between pages announces the new page to screen readers.
- Search and sharing: a full description, link previews with a picture for social networks and messaging apps, structured data, a sitemap, and icons for every major browser and device, including "Add to Home Screen".

### Changed

- Built to meet WCAG 2.2 Level AA; the automated accessibility checks now include the WCAG 2.2 rules.
- On phones, the main navigation folds into a Menu button.
- The site moves to its own address, https://dinoverse.adrianeyre.co.uk.
- The world maps on Home and "Where fossils were found" now show the real continents, from Natural Earth.

## [0.1.0] - 2026-12-14

The first version, built in phases from the product requirements.

### Added

- Phase 8: augmented reality onboarding and device checks, creature sounds with captions, ambient soundscapes, and the accessibility pass (PR #124).
- Phases 5 to 7: My Collection, My Journal, My Dino Park, Design Your Own Dinosaur, paint-by-part, printables, colouring pages, fact cards and 3D-printable models (PR #120).
- Phases 4 and 5: the games hub and its games, the world map, the timeline, the fossil map and the AR proof of concept (PR #114).
- Phases 2 and 3: the Hero set of Creatures and the quizzes (PR #111).
- Phases 1 and 2: explorer profiles, the mini quiz, browsing and the size comparison (PR #103).
- Phases 0 and 1: the foundations and the 3D viewer (PR #102).

### Fixed

- Licences checked again by eye, and the estimates and model compromises reviewed (PR #125).
