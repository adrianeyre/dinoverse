# Dinoverse design system

How Dinoverse looks, and the rules that keep every page looking like the same product. The tokens live in [`src/styles/tokens.css`](src/styles/tokens.css) and the shared base styles in [`src/styles/base.css`](src/styles/base.css). This document explains them and says how to use them. If the code and this file disagree, fix one of them in the same pull request.

The craft rules come from the [Stageshow](https://github.com/benjitaylor/skills/tree/main/stageshow) skill's still-frame guidance (restraint, spacing and alignment, icons, colour), applied to a real site rather than a mock-up.

## The look: a sunny valley

The top of every page opens onto **the Dinoverse valley**: a rendered prehistoric scene with a lake, a gently smoking volcano, conifer forest, ferns and some of our own Creatures (see Imagery). Below it are warm parchment pages, with a deep fern green for actions and amber for highlights. Shapes are chunky and rounded, with soft, clay-like shadows, and Baloo 2 headings sit over Nunito text. Where a surface sits over the picture (the header, the hero card, the quick links and the pinned footer), it is **frosted glass**: the surface colour at 78–88% with a blur, so the scene shows through but text always sits on a plain colour.

It is for children, so it is friendly and big, but it is a real product: calm surfaces, one clear thing to do on each screen, and nothing decorative that does not help a child find or understand a Creature.

Five ideas carry it:

1. **One thing leads.** Every screen has one subject (the 3D Creature, the quiz question, the game board) and everything else is quieter.
2. **Smaller things sit closer.** A title is closer to its subtitle than to the next card; a card is closer to its neighbour than to the next section. Space shows what belongs together.
3. **One gap for one job.** A row of buttons is spaced the same on every page. Use the spacing roles below, never a one-off number.
4. **Even insets, concentric corners.** Content is the same distance from every edge of its box, and a shape inside a rounded shape has the outer radius minus the inset.
5. **Words, not decoration.** Real labels on what children use, Lucide icons beside them, emoji only as pictures (content), never as icons.

## Colour

All colours are 6-digit hex tokens so [`contrast.test.ts`](src/styles/contrast.test.ts) can check every pair: 4.5:1 for text, 3:1 for borders and icons (WCAG 2.2 AA). Never write a hex value in a component; add a token if you need a new one, and add its pairs to the contrast test.

| Token | Use |
|---|---|
| `--color-bg` | The page (parchment) |
| `--color-surface` | Cards, panels, tiles, the header and footer |
| `--color-surface-alt` | Selected or hovered quiet surfaces; chip fills |
| `--color-surface-sunken` | Wells: a board, a tray, a drop zone |
| `--color-primary` / `-hover` / `-strong` | Actions, the current page, the selected thing |
| `--color-primary-soft` | Icon chips, hover fills on links |
| `--color-accent` / `--color-accent-soft` | Highlights: Dino of the Day, a badge just earned. Sparingly. |
| `--color-accent-strong` | Text and icons on `--color-accent-soft` (the hero's eyebrow label) |
| `--color-sky-soft` / `-strong`, `--color-berry-soft` / `-strong` | Friendly tints for icon chips (quick-link tiles), in turn with fern and amber. Decoration beside a label, never status. |
| `--color-text` / `--color-text-muted` | Body text and secondary text (meta, captions, hints) |
| `--color-link` | Links in running text |
| `--color-border` | Borders on controls (secondary buttons, fields) |
| `--color-border-subtle` | Borders on surfaces (cards, panels, tiles) |
| `--color-danger` / `--color-success` | Status only: wrong and right answers, errors, the favourite heart |
| `--color-viewer-top` / `-bottom`, `--color-ground` | The 3D scene and picture backgrounds |

Rules:

- **Status colour means status.** Green and red are for right and wrong, not decoration.
- **A filled button keeps its colour under the pointer**: one step darker (`-hover`), never a grey swap.
- **No redundant borders.** A surface gets `--color-border-subtle` *or* sits on a different-coloured ground, not a border plus a heavy shadow plus a fill change.
- **High contrast** (`data-contrast="high"`) swaps every token for a black, white and yellow set and turns shadows off. Anything you build must still read with shadows off, so separate surfaces with a border, not with a shadow alone.

## Type

| Token | Size | Use |
|---|---|---|
| `--font-size-xxl` | 36–56px, fluid | Page title (`h1`) |
| `--font-size-xl` | 28–36px, fluid | Section title (`h2`) |
| `--font-size-lg` | 24px | Card and panel titles (`h3`), a Creature's name on a card |
| `--font-size-md` | 20px | Body text (the default) |
| `--font-size-sm` | 16px | Controls in dense places (nav, header, footer, chips), meta and captions |
| `--font-size-xs` | 15px | The footer only |

- **Two families.** `--font-display` (Baloo 2) for headings, the wordmark and a Creature's name on a big card; `--font-body` (Nunito) for everything else. Monospace never.
- **Weights:** 400 for reading, 700 for labels and controls, 800 for headings and names. One step of weight per level, not two.
- **Line height:** 1.6 for paragraphs, 1.15 for headings, 1.2 to 1.35 for one- or two-line labels. Small text never goes below 1.3.
- **Sentence case** everywhere. Capitals only for the small eyebrow labels ("EXPLORE · LEARN · PLAY", "DINO OF THE DAY"), which get `letter-spacing: 0.04em` to `0.06em`.
- **Measure:** running text stops at `--measure` (68 characters).
- **Glossary words** are capitalised as in [`GLOSSARY.md`](GLOSSARY.md) (Creature, Life view, Fossil view and so on).
- The dyslexia-friendly font (`data-font="dyslexic"`) replaces both families; never hard-code a family.

## Spacing

### The scale

Every space is a step of a 4px-based scale. Do not use any other number.

| Token | px |
|---|---|
| `--space-1` | 4 |
| `--space-2` | 8 |
| `--space-3` | 12 |
| `--space-4` | 16 |
| `--space-5` | 24 |
| `--space-6` | 32 |
| `--space-7` | 48 |
| `--space-8` | 64 |
| `--gutter` | 16–32, fluid: the page's side margin |

### The roles

Components use these role tokens, so one kind of gap is the same size everywhere. Reach for a raw step only when no role fits, and then say why in a comment.

| Role | Value | Between |
|---|---|---|
| `--gap-pair` | 4px | A title and its subtitle or meta: one item |
| `--gap-inline` | 8px | An icon and its label; chips in a row |
| `--gap-controls` | 12px | Buttons in a toolbar or an action row; tiles in a link grid |
| `--gap-grid` | 16–24px, fluid | Cards in a grid |
| `--gap-block` | 24px | Blocks inside a section; a section's heading block and its content |
| `--gap-section` | 48px | One page section and the next |
| `--inset-tile` | 12px | Inside small surfaces: tiles, chips with icons, popovers |
| `--inset-card` | 16px | Inside cards |
| `--inset-panel` | 16–24px, fluid | Inside panels and fieldsets |
| `--inset-hero` | 24–48px, fluid | Inside the home hero |

### The rules

- **Smaller things sit closer.** `--gap-pair` < `--gap-inline` < `--gap-controls` < `--gap-grid` < `--gap-block` < `--gap-section`. If two things are further apart than the next level up, they no longer read as a group.
- **A title over its subtitle is one item:** 4px between them, and the air comes from the card's inset, not from spreading the lines apart.
- **Headings sit closer to what follows than to what came before.** `h1`–`h4` have 12px below them; sections have 48px above them. A page's first paragraph after its `h1` ends with a full `--gap-block`.
- **Even insets.** Text and controls are the same distance from every edge of their surface, including the bottom. A comfortable top does not excuse a cramped bottom.
- **Never touching.** Text never touches the edge of its box or a neighbour: a fixed `gap`, never leftover `space-between` space.
- **Badges and buttons over a picture** (the favourite heart on a card) sit a clear 12px inside the picture's corner, never 2 to 6px from it.
- **No near-misses.** Edges 1 to 3px apart look like a mistake: line them up exactly or part them by at least 8px.
- **No empty bands.** A card should not have a tall empty strip because its neighbour's text wrapped. Shorten or shrink the text that wraps (meta goes to `--font-size-sm`) before stretching boxes.
- **Grids end full.** A grid of links or tiles should not end with one orphan on its own row or one empty slot. Choose a count or a column rule that fills the rows.

## Shape

| Token | px | Use |
|---|---|---|
| `--radius-sm` | 8 | Small inner shapes: thumbnails inside cards, icon chips inside tiles |
| `--radius-md` | 16 | Cards, tiles, fields |
| `--radius-lg` | 24 | Panels, fieldsets, the 3D viewer, big feature cards |
| `--radius-xl` | 32 | The home hero only |
| `--radius-pill` | 999 | Buttons, chips, the nav, badges |

**Nested shapes are concentric.** An inner radius is the outer radius minus the inset between them: a 16px tile with an 8px inset holds an 8px icon chip (`calc(var(--radius-md) - var(--space-2))`). A circle stays a circle (`50%`) only for things that really are round: a dot, a colour swatch, an avatar.

Borders are 2px. A 3px border means "chosen" (the selected answer, the Dino of the Day card).

## Depth

| Token | Use |
|---|---|
| `--shadow-card` | Cards, panels, the quick-links panel |
| `--shadow-lift` | A card under the pointer: lifted further, with a soft sky-tinted glow |
| `--shadow-raised` | The one featured card on a screen (Dino of the Day) |
| `--shadow-button` / `-pressed` | Buttons and tiles: a crisp lip that sinks when pressed |
| `--shadow-bar` | The pinned footer |
| `--shadow-float` | Popovers, the open mobile menu, panels floating over a 3D scene or the map |
| `--ring-selected` | The chosen item in a picker: a part, a colour, a slot |

One shadow per job. A new shadow says something new or it is a mistake. In high contrast every shadow is `none`, so nothing may depend on a shadow alone to be seen.

## Icons and imagery

- **One icon family: [Lucide](https://lucide.dev).** It is already a dependency and the nav, tiles and footer use it. Never mix in another set, and never draw an icon by hand.
- **One stroke:** `strokeWidth={2.25}` (`--icon-stroke`). **Three sizes:** 18px (`--icon-sm`) in dense rows and the footer, 20px (`--icon-md`) in buttons, nav and chips, 24px (`--icon-lg`) in tiles and headings.
- **Icons are decoration for a word.** Always `aria-hidden="true" focusable="false"`, always beside a visible label (or the button has an `aria-label`).
- **Emoji are content, never icons.** An emoji may be a *picture*: a game's card art, a badge, a quiz result, a Creature's group in data. It may not stand in for an icon on a button, a chip, a filter, a heading or a label. Replace those with the Lucide icon that means the same thing (`Volume2` for read aloud, `Heart` for favourite, `Ruler` for size, `Bone` for fossil, `Palette` for colour, `Camera` for a picture, `RotateCcw` for reset, and so on).
- **When an emoji is a picture,** it sits in its own art panel at picture size (48px or more), centred in a tinted area that spans its card's width. Never as a narrow strip, never at text size beside a label.
- **Real imagery first.** Creature renders and photos come from `public/images`; never an invented illustration where a real picture exists.
- **The valley.** `SceneBackdrop` draws the scene behind the top of every page: tall and clear on Home (the hero), a short band washed with the page colour elsewhere. It is rendered from code by `npm run scene` (`scripts/scene/hero_scene.py`, Blender), using only our own Creature models and CC0 textures, and published as WebP at five landscape widths and three portrait widths (phones get a portrait crop aimed at the sauropods and the volcano). It is decoration: no alt text, hidden from assistive technology, and switched off in high contrast, Windows Contrast Themes and print. Never put text straight onto it; text goes on a frosted surface.
- **Frosted surfaces** use `color-mix(in srgb, var(--color-surface) 78–88%, transparent)` with `backdrop-filter: blur(14–16px)`, and an `@supports not (backdrop-filter…)` fallback to the solid surface.
- **Thumbnails** are shown at 2:1, cropped from the top (`object-position: 50% 100%`), so the render's pale horizon edge never shows.

## Motion

- `--motion-fast` (120ms) for colour and press, `--motion-normal` (220ms) for lifts and moves, `--motion-slow` (400ms) for scene changes. `--motion-ease` for most things, `--motion-spring` for a playful lift.
- **Every motion has a cause:** a hover lift, a press, a right answer. Nothing moves on its own in a loop except the 3D Creature.
- **Reduced motion is respected twice:** the media query and the "Less movement" setting (`data-reduced-motion`). Both set the motion tokens to 0ms, so always animate with the tokens, never with a hard-coded duration.

## Layout

- **The page:** `Layout` gives every page a header, a `<main>` up to `--content-width` (76rem) with `--gutter` at the sides, and the footer. Pages never add their own side margins.
- **Page rhythm:** `h1`, then an intro paragraph, then `--gap-block`, then the page's content, with `--gap-section` between its sections.
- **Phones first.** Every page works at 320px wide and at 200% zoom with no sideways scroll. At 390px it should look *designed* for the phone, not squeezed: fewer columns, icons over labels, panels stacked.
- **Tap targets:** 48 × 48px minimum (`--tap-target`) for every link, button and control; the footer's quiet links may be 36px on a mouse and 48px on touch.

## Components

### Shared primitives (in `base.css`)

Use these before writing a new class for the same job.

| Class | What it is |
|---|---|
| `button`, `.button` | The primary button: fern pill, white label, lip shadow, 48px tall, 24px side padding |
| `.secondary` | The secondary button: white pill, `--color-border` outline |
| `.actions` | A row of buttons or chips: wraps, never squeezes, `--gap-controls` between them |
| `.panel` | A raised surface for a group: `--inset-panel`, `--radius-lg`, subtle border, card shadow |
| `.visually-hidden` | Text for screen readers only |
| `a.inline` | A link laid out inline (not as a 48px flex target) |

**A specificity trap:** `base.css` makes every `a:not(.inline)` a centred `inline-flex` 48px target, and that selector outranks a single module class. A link styled as a card or a left-aligned tile needs two classes (`.contents .jump`, `a.card`) or the `inline` class, or its content will be centred and shrink-wrapped.

### Buttons

- **Primary** for the one main action on a screen; **secondary** for the rest. Two primaries side by side means one of them is wrong.
- An icon in a button is 20px, before the label, with `--gap-inline` (8px) between. The label keeps its size; the icon never shrinks (`flex: none`).
- A row of buttons is `.actions`. If a row wraps so one button sits alone on the second line, regroup the row (split the actions into two labelled groups, or move the odd one out) instead of leaving the orphan.
- A pressed toggle (`aria-pressed="true"`) is filled with `--color-primary`; it is not shown by colour alone (it also changes weight or icon).

### Cards

- A card is `--color-surface`, a 2px `--color-border-subtle` border, `--radius-md`, `--shadow-card`, with an even inset (12px for a picture card, 16px for a text card).
- A picture card: picture, then a title-and-meta pair (4px apart). Meta is `--font-size-sm` and muted, so it stays on one line.
- Cards in a grid share one height per row, and their content starts at the top.
- A card whose whole area is a link lifts 4px on hover with `--motion-normal`.

### Panels and fieldsets

- A panel groups related controls or content. `--inset-panel` inside, `--radius-lg`.
- A fieldset is a panel with a `legend` as its title. Its options are an `.actions`-style row of chips.

### Shelves

- A shelf is a titled row of Creature cards that scrolls sideways (`CreatureShelf`): an icon chip, a title over one line of blurb (a pair), Previous and Next buttons on a mouse, and "See all", which opens Browse with the shelf's filters.
- Home shows themed shelves (`src/app/home-shelves.ts`) worked out from the data, never hand-picked: a new Creature lands on the right shelves by itself. A shelf with fewer than four Creatures is hidden; each shows up to twelve.
- The row is a plain list of links, so keyboard and screen reader users meet every card in order. It snaps card by card; on phones it runs to the screen's edges so the next card peeks in.

### Chips and filters

- A chip is a pill, 48px tall, `--font-size-sm`, with an optional 18–20px Lucide icon before its label and `--gap-inline` between.
- Pressed is filled (`--color-primary` and `--color-on-primary`), not just outlined.

### Fields

- 48px tall, 2px `--color-border`, `--radius-pill` for single-line search, `--radius-md` for multi-line. The label sits above or before with `--gap-inline`, never inside as a placeholder only.

### Header and footer

- **Header:** the logo and wordmark, the nav as pills (16px labels with 20px icons), and the Mute button, all at the same 16px label size and 48px height. Under 68rem the nav folds behind a Menu button into a panel with `--shadow-float`.
- **Footer:** quiet text buttons at `--font-size-xs` with 18px icons. Pinned to the bottom when there is room; ends the page otherwise.

## Accessibility

Accessibility is a requirement here, not a polish step (see [`docs/accessibility.md`](docs/accessibility.md)). Design changes must keep:

- 4.5:1 text and 3:1 non-text contrast in both the normal and the high-contrast set.
- A visible 3px focus ring (`--color-focus`) with a 3px offset on everything focusable.
- 48px targets, no sideways scroll at 320px or 200% zoom, no meaning carried by colour alone.
- Windows Contrast Themes (`forced-colors`): borders where shadows carried the shape.

## Checking a change

1. Look at the page at 1280 × 800 and at 390 × 844, and at 320px wide.
2. Check the spacing against the roles above: are pairs 4px, controls 12px, sections 48px? Are insets even on all four sides?
3. Look for the usual faults: an emoji used as an icon, a button alone on its own row, a card with an empty band, a label touching its box, a grid with a gap at its end.
4. Turn on high contrast and "Less movement" in Settings and look again.
5. Run `npm run lint`, `npm run typecheck` and `npm test` (the contrast test runs with the unit tests).
