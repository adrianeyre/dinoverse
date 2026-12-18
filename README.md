# Dinoverse

Dinoverse is a kid-friendly website for exploring prehistoric creatures in realistic 3D and augmented reality, with facts, read-aloud, quizzes, games and a personal collection. More than a hundred Creatures, from the Triassic to the end of the Cretaceous, can be spun round, seen as a skeleton, compared with a bus or a child, and placed life-size in your room. It is a family project, built as a static site with no backend, no accounts, no ads and no tracking. It is hosted free on GitHub Pages.

**Live site:** <https://dinoverse.adrianeyre.co.uk>

## Screenshots

<p align="center">
  <img src="docs/images/screenshots/home-desktop.png" alt="The Dinoverse home page on a computer: a rendered prehistoric valley with a lake and a smoking volcano, a full-width smoked-glass welcome card with Start exploring and Play a game buttons on its right, and the quick links below" width="900">
</p>

<table>
  <tr>
    <td align="center" width="50%">
      <img src="docs/images/screenshots/home-phone.png" alt="The home page on a phone, with the valley picture cropped upright behind the welcome card" width="260"><br>
      <sub>Home on a phone</sub>
    </td>
    <td align="center" width="50%">
      <img src="docs/images/screenshots/creature-shelves.png" alt="Rows of Creature picture cards on the home page, grouped into shelves such as Famous favourites and Gentle giants" width="420"><br>
      <sub>Creature shelves on Home</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/images/screenshots/world-map.png" alt="The world map on Home: the continents listed on the left with their Creature counts, and each continent in its own colour on the map, with Brazil named next to the pointer and South America lit up in the list" width="420"><br>
      <sub>The world map, naming the country under the pointer</sub>
    </td>
    <td align="center">
      <img src="docs/images/screenshots/creature-page.png" alt="A Creature's page with its 3D model in the viewer, the Life and Fossil switch, and buttons for labels, habitat and saving a picture" width="420"><br>
      <sub>A Creature's page with the 3D viewer</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/images/screenshots/browse.png" alt="The Browse page with a search box and filters for what it ate, when it lived, how big and how it moved, above a grid of Creature cards" width="420"><br>
      <sub>Browse, with search and filters</sub>
    </td>
    <td align="center">
      <img src="docs/images/screenshots/size-lineup.png" alt="The Size lineup: several Creatures standing side by side in 3D next to a grown-up, with the Your lineup cards and the Add Creatures picker" width="420"><br>
      <sub>The Size lineup and its picker</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="docs/images/screenshots/memory-match.png" alt="Memory Match: a grid of cards, some turned over to show a Creature, its name or its footprint" width="420"><br>
      <sub>Memory Match</sub>
    </td>
    <td align="center">
      <img src="docs/images/screenshots/volcano-maker.png" alt="Volcano Maker: a 3D volcano erupting lava, with controls for its type, shape, lava and setting" width="420"><br>
      <sub>Volcano Maker</sub>
    </td>
  </tr>
</table>

## What you can do

- **Meet the Creatures.** Spin each one round in 3D, switch between its Life view and Fossil view, tap Hotspots for facts, hear its name and its sounds, and have everything read aloud.
- **See how big they were.** Stand a Creature next to a child, a grown-up, a bus, a house or a football goal, line several up side by side, or place one life-size (or table-top size) in your room with AR.
- **Find them.** Browse with search and filters, explore the world map and the fossil map, and travel through the Timeline to see who lived at the same time.
- **Learn and play.** Mini quizzes and the Big quiz, eight games (Fossil Dig, Build a Dinosaur, Guess the Dino, Diet Sorting, Memory Match, Fact or Fib?, Dino Top Trumps and Footprint Tracker), the Skeleton explorer and About the science.
- **Make things.** Design a dinosaur, paint a Creature part by part, build and erupt a volcano in Volcano Maker, and print colouring pages, fact cards and 3D-printable models.
- **Collect.** Stickers, Badges, a Rank, a daily streak, a Journal of everything you have done and your own Dino Park.
- **Made for every child.** Easy and Expert Levels, high contrast, less movement, dyslexia-friendly letters, keyboard and screen reader support, and a Parent gate for grown-up settings.

The [feature tour](docs/guide/features.md) covers every page in detail.

## Quick start

You need Node.js 22 or later (see `.nvmrc`).

```sh
npm install
npm run dev          # start the app locally at http://localhost:3225/
npm run build        # build the static site into dist/
npm run preview      # serve dist/ at http://localhost:3225/
```

Before you push, run `npm run lint`, `npm run typecheck`, `npm test` and `npm run check:gates`. [Getting started](docs/guide/getting-started.md) lists every script.

## Documentation

### Guide

| Page | What it covers |
| --- | --- |
| [Feature tour](docs/guide/features.md) | Every page and feature, from Home and the 3D viewer to the games, the Journal and Settings. |
| [Getting started](docs/guide/getting-started.md) | Prerequisites, installing, every npm script, the local port and troubleshooting. |
| [Architecture](docs/guide/architecture.md) | The stack, how the code is organised, routing, saved state, content, privacy rules, performance and the 3D and AR approach. |
| [Search, sharing and icons](docs/guide/seo-and-icons.md) | Site metadata, prerendered pages, structured data, the sitemap, the manifest and the device icon set. |
| [Quality and CI](docs/guide/quality-and-ci.md) | Linting, type checks, unit and end-to-end tests, the six content gates and the GitHub Actions deploy. |
| [Content and assets](docs/guide/content-and-assets.md) | Adding Creatures, Credits and licences, and the tools that make thumbnails, sounds, colouring pages, print models, the world map and the valley picture. |
| [Creature gallery](docs/guide/creatures.md) | Every Creature with the picture rendered from its 3D model, what its name means, when and where it lived, its size, diet and facts. |
| [Accessibility and privacy](docs/guide/accessibility-and-privacy.md) | How Dinoverse works for every child, and the privacy and safety promises. |

### Reference

- [`DESIGN.md`](DESIGN.md): the design system and style guide (colour, type, spacing roles, icons, components). Follow it for any UI change.
- [`GLOSSARY.md`](GLOSSARY.md): the domain language (Creature, Life view, Fossil view, Hotspot, Level and so on). Please use these terms in code and issues.
- [Product requirements (PRD)](docs/product-requirements-document/dinoverse.md): what we are building, and in which phase.
- [Architectural decision records](docs/architectural-decision-record/): why the stack and the hosting look the way they do.
- [Adding a Creature](docs/adding-a-creature.md): the step-by-step guide for new content.
- [Accessibility](docs/accessibility.md), [performance](docs/performance.md) and [content log](docs/content-log.md).
- [`CHANGELOG.md`](CHANGELOG.md): what changed in each version (shown from the site's footer).

## Privacy

The repository is public. Never commit personal details such as a child's name or family measurements. Those are entered at runtime and stay in the browser's `localStorage`. See [Accessibility and privacy](docs/guide/accessibility-and-privacy.md).
