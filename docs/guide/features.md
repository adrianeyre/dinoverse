# Feature tour

[Back to the README](../../README.md)

A walk through every page in Dinoverse, in the order a child is likely to meet them. The words used here (Creature, Life view, Fossil view, Hotspot, Level, Sticker, Badge and so on) are defined in [`GLOSSARY.md`](../../GLOSSARY.md). Every page has its own address, shown after each heading, so you can link straight to it. Most pages change their wording at the Easy Level, with shorter sentences and simpler questions.

## Home (`/`)

![The Dinoverse home page on a computer, with the valley picture behind the welcome card](../images/screenshots/home-desktop.png)

- **The valley hero.** The top of the page is the Dinoverse valley: a rendered prehistoric scene with a lake, a smoking volcano, conifers, ferns and some of the Creatures. Phones get an upright crop aimed at the sauropods and the volcano. Other pages show a soft, washed-out band of the same picture behind their titles. How the picture is made is in [Content and assets](content-and-assets.md#the-valley-picture).
- **The welcome card.** A see-through smoked-glass card, as wide as the rest of the page, greets the explorer by name (if a grown-up has set one), with Start exploring and Play a game buttons and the promise "Free for everyone. No ads, no accounts, no tracking."
- **Dino of the Day.** One Creature is featured each calendar day.
- **Streak.** After the first visit, a short message shows the current daily streak.
- **Quick links** to Quizzes, Games, My Collection, My Journal, My Dino Park, Design a dinosaur, Volcano Maker, the Skeleton explorer, the Timeline, Where were fossils found?, About the science and Printables. On phones they sit two to a row.

<img src="../images/screenshots/home-phone.png" alt="The home page on a phone, with the valley picture cropped upright behind the welcome card" width="260">

### The world map

<img src="../images/screenshots/world-map.png" alt="The world map on Home: the list of continents with their Creature counts on the left, and the map on the right with Brazil named next to the pointer and South America highlighted in the list" width="600">

"Explore the Dinoverse" is a real world map from Natural Earth, with every country's border and each continent in its own colour. Nothing is drawn over the map, so every country can be seen and pointed at. On the left, as tall as the map, is the list of continents: each has a button with its colour, its name and the number of Creatures whose fossils were found there (on phones the list sits under the map). Choosing one lists those Creatures, with Back to the map to return. The chosen continent is kept in the address (`/?region=…`), so the Back button works.

Point at a country with a mouse or pen and a label names it and its continent, such as "Brazil, South America", and that continent's name lights up in the list. It works the other way too: point at or tab to a name in the list and its continent stands out on the map while the others fade. Press Escape to hide the label. Tapping or clicking a country chooses its continent. The label is a visual extra: the continent buttons stay the way to use the map with a keyboard or screen reader. Optional ambient sounds for each region can be turned on in Settings.

### Creature shelves

<img src="../images/screenshots/creature-shelves.png" alt="Rows of Creature picture cards on the home page, grouped into shelves" width="600">

"Meet the Creatures" shows rows of Creature cards that scroll sideways: Famous favourites, Gentle giants, Mighty meat-eaters, Flyers and swimmers, and Small but speedy. Each shelf has one line about what its Creatures share, Previous and Next buttons on a mouse, a swipe on touch, and See all, which opens Browse. A Browse all button lists every Creature.

## Browse (`/browse`)

<img src="../images/screenshots/browse.png" alt="The Browse page with a search box and filters above a grid of Creature cards" width="600">

Every Creature as a picture card showing its kind and period. Search by name or nickname ("rex" finds T. rex) and filter by:

- **What it ate:** meat, plants, both or fish.
- **When it lived:** the period.
- **How big:** a size band.
- **How it moved:** land, flying or swimming.
- **Mine:** Favourites only.

Within one filter any choice can match; across filters all must match. The search and filters live in the address, so Back returns to the same results.

## A Creature's page (`/creatures/<id>`)

<img src="../images/screenshots/creature-page.png" alt="A Creature's page with its 3D model in the viewer" width="600">

- **Name and pronunciation.** Tap to hear the Creature's name spoken.
- **Read aloud** reads the introduction; every fact has its own read-aloud button, and Read all the facts reads them in turn. Read-aloud uses on-device voices (see [Architecture](architecture.md#speech)).
- **Favourite** (the heart) adds it to your Favourites.
- **Buttons** to How big?, Name the bones (Skeleton explorer, where the Creature has bone labels), Colour it in (Paint mode, where the Creature has paint regions) and its Mini quiz.
- **The 3D viewer**, described below.
- **Quick facts** and **Did you know?**, each with read-aloud.
- **Sounds:** the Creature's call and footsteps, with captions. These are self-made, and an Honesty label says so, because nobody has ever heard a real one.
- **What scientists are not sure about:** Honesty labels with links to About the science.
- **Meet its neighbours:** Creatures that lived at the same time, with a link to the full list.
- **Similar to…:** related Creatures.
- **Stickers.** Meeting a Creature and finishing its Mini quiz earns its Sticker.

### The 3D viewer

- Drag to spin, pinch or scroll to zoom. Spin Creatures slowly can be turned on in Settings.
- **Life and Fossil** switch between the Life view and the Fossil view. Where both models line up, a **Blend** slider crossfades between them.
- **Hotspots:** tappable markers with a short fact about a body part. **Labels** hides or shows them.
- **Habitat** stands the Creature in a high-resolution photo of a place like the one it lived in (desert, dry scrubland, conifer forest, forest stream, lakes and rivers, or rocky coast). Press it again for the plain backdrop.
- **Move** plays a model's animations, where it has any.
- **Reset view** and **Save a picture** (a PNG of what is on screen).
- **See it in your room (AR):** Life-size or Table-top size, for the Life or Fossil model. On a computer, a QR code opens the same page on a phone. A short introduction explains AR the first time. See [Architecture](architecture.md#the-3d-viewer-and-ar).
- Without WebGL, a picture of the Creature is shown instead.

### How big? (`/creatures/<id>/size`)

Size view stands the Creature next to a Reference object at true scale: a grown-up, A Child (a typical seven-year-old, 1.2 m tall, or your own child's height set in Settings), a London double-decker bus, a three-storey house or a football goal. Each is a credited 3D model at its real size. Show habitat stands both in the Creature's habitat photo.

### Who lived at the same time? (`/creatures/<id>/same-time`)

Which Creatures lived at the same time as this one, and which lived at other times.

### Mini quiz (`/creatures/<id>/quiz`)

Three questions about one Creature, worded for the current Level.

### Colour it in (`/creatures/<id>/paint`)

Paint mode: colour the Creature's Life model part by part (head, legs, tail and so on) and save the Painting.

## Size lineup (`/lineup`)

<img src="../images/screenshots/size-lineup.png" alt="The Size lineup with several Creatures side by side and the picker" width="600">

Up to eight Creatures standing side by side at true scale, next to a grown-up.

- **Your lineup** shows the chosen Creatures as small picture cards, each with a Remove button, plus Clear all.
- **Quick lineups:** Famous faces, Biggest giants, Tiny and mighty, and Meat-eaters.
- **Add Creatures** has a search, a How big filter and a grid of pictures with a tick on the ones already in the lineup. On a big screen it sits beside the 3D view; on a phone or tablet it opens as a pop-up.
- **Sort** by Length, Height or Weight with one switch.

The lineup is kept in the address, so a link to a lineup opens it again.

## Timeline (`/timeline`)

A scrubber through the Triassic, Jurassic and Cretaceous in millions of years. Show a period to see who was alive then, and read about the end of the dinosaur time.

## Where fossils were found (`/fossil-map`)

The same real world map, with the continents where each Creature's fossils were found listed on its left with a bone and a count, just like the Home map. It is drawn locally as SVG, with no map tiles, and names countries under the pointer and lights up their continent in the list like the Home map.

## Skeleton explorer (`/skeleton`, `/skeleton/<id>`)

A Creature's skeleton close up in a museum-style gallery, with a stone plinth, soft shadows and realistic lighting. Every bone label is on screen at once, joined to its bone by a line: the anatomical name (such as "Femur"), the everyday name ("Thigh bone") and a fact you can have read aloud. Only Creatures with a Fossil model and bone labels appear here, T. rex first. Open it from Home or with Name the bones on a Creature's page.

## Quizzes

- **Big quiz** (`/quiz`): mixed questions from many Creatures. Play again brings new questions where it can.
- **Mini quiz:** on each Creature's page.

Grown-ups can read every question and answer in the **Question bank** (`/settings/questions`), behind the Parent gate. Questions live in `src/data/questions.json`, so changing them is a code change.

## Games (`/games`, `/games/<id>`)

<img src="../images/screenshots/memory-match.png" alt="Memory Match: a grid of cards, some turned over" width="600">

Each game's code loads only when it is played. Game timers follow the Level.

| Game | What you do |
| --- | --- |
| Fossil Dig | Brush away the dirt to find buried bones, then put them together like a jigsaw to find out which Creature it was. |
| Build a Dinosaur | Drag each missing bone to its space on a skeleton, or tap a bone and then its space. |
| Guess the Dino | Guess the Creature from its shadow or footprint; the clues get easier if you are not sure. |
| Diet Sorting | Sort Creatures into plant-eater, meat-eater or both, using their teeth as a clue. |
| Memory Match | Turn over two cards at a time to find each Creature and its matching name or footprint. The whole board fits on one screen. |
| Fact or Fib? | Swipe right or tap Fact if a sentence is true; swipe left or tap Fib if it is made up. |
| Dino Top Trumps | Pick the stat you think is biggest (speed, weight, bite force or length) to beat the computer's card. |
| Footprint Tracker | Look at each track and pick the Creature that made it. |

## Rewards and your own things

- **My Collection** (`/collection`): your Stickers (one per Creature), the ones still to find, your Badges and your Rank.
- **Badges:** Quiz Starter, Quiz Explorer, Sticker Finder, Sticker Collector, Creature Spotter, Three-Day Explorer, Week Explorer, Super Explorer, Game Starter, Game Explorer, Game Champion and Volcanologist, each for reaching a milestone.
- **Rank:** Junior Digger, Fossil Hunter, Dino Detective and Professor Rex, earned by collecting Badges.
- **Streak:** a forgiving daily streak. A missed day never takes away your best; the run simply starts again with a kind word.
- **My Journal** (`/journal`): Creatures you have met, your Badges, best quiz scores, games finished, your Creations and your Volcanoes, which you can reopen, change or delete.
- **My Dino Park** (`/park`): place up to eight of your Creatures in a park split by a fence. Plant-eaters live in the meadow, meat-eaters in the enclosure, and omnivores in either.

## Making things

### Design a dinosaur (`/create`)

Mix a head, body, tail, colours and a pattern, name your Creation and keep it in your Journal (up to 50).

### Volcano Maker (`/volcano`)

<img src="../images/screenshots/volcano-maker.png" alt="Volcano Maker: a 3D volcano erupting lava, with its controls" width="600">

Build a volcano in 3D and watch it erupt. Start from one of six real Volcano types (shield, stratovolcano, cinder cone, caldera, lava dome or fissure), each with a fact and a real example. Change its height, slope, crater, vents, snow cap, rock, lava colour and how runny it is, its eruption (gentle ooze, lava fountain or explosive) and its setting (island, jungle, desert or icy, by day or night). Erupt!, Pause and Surprise me are in the toolbar, with rumbling, bubbling and booming sounds shown as captions too, a tiny dinosaur for scale and Save a picture. Name it and save up to 20 Volcanoes in your Journal. Saving the first one earns the Volcanologist Badge. See [ADR 0008](../architectural-decision-record/0008-procedural-volcano-maker-with-shader-lava.md).

### Printables (`/printables`)

Colouring pages, fact cards printed as trading cards (nine to an A4 or US Letter sheet), and **3D-printable models** (`/printables/3d-models`): solid, manifold STL files made from the AR models.

## About the science (`/about-science`)

How scientists know what they know: bones, feathers, footprints, colour and sound, with what is known and what is still a guess. Honesty labels across the site link to the right section.

## Settings (`/settings`)

Settings sit behind the **Parent gate**, a multiplication question only a grown-up can easily answer. Passing it unlocks gated areas for this visit only; a reload locks them again. The Parent gate also guards resetting progress, personal details and every outbound link.

- **Level:** Easy or Expert (the default). It chooses fact wording, quiz question variants and game timers. Suggest a Level change can be turned on or off.
- **Explorer name** and **A Child height**, kept only in this browser.
- **Read-aloud:** the voice (British, American or Irish English, male or female) and reading speed, with Try the voice.
- **Sound:** mute, volume, sound effects and world map ambience.
- **Seeing and moving:** high contrast, less movement, dyslexia-friendly letters and Spin Creatures slowly.
- **See it in your room (AR):** AR options.
- **Progress:** save a backup file of progress, load one, or reset progress.

## Credits (`/credits`)

Every model, picture, sound and read-aloud voice with its licence, author, source and the changes we made.

## Footer

On every page: the website design credit (linking to the source on GitHub), the version (which opens the [changelog](../../CHANGELOG.md)), and the Privacy Policy, Terms and Conditions, Cookie Policy and Accessibility Statement, each in a pop-up. Their text is Markdown in `src/content/legal/`; update the "Last updated" date when you change one. On larger screens the footer stays pinned to the bottom of the screen.

## Page not found

Any address with no page shows a friendly Page not found with a link back to Home.
