# Accessibility

How Dinoverse meets PRD P2, §11.2 and §11.3, from the accessibility pass in #99. Update this when
you add a page, a game or a new kind of media.

## Settings that follow the device

| Setting | Saved as | Default | Where it applies |
|---|---|---|---|
| High contrast | `settings.highContrast` (`boolean \| null`) | `null`: follow `prefers-contrast: more` | `data-contrast="high"` on `<html>` switches the token set in `src/styles/tokens.css` |
| Less movement | `settings.reducedMotion` (`boolean \| null`) | `null`: follow `prefers-reduced-motion: reduce` | `data-reduced-motion="true\|false"` on `<html>` |
| Dyslexia-friendly letters | `settings.dyslexiaFont` (`boolean`) | off | `data-font="dyslexic"` on `<html>` swaps `--font-body` to OpenDyslexic |

- `src/hooks/useReducedMotion.ts` works out the value in use: the grown-up's choice if there is
  one, otherwise the device. `src/app/Layout.tsx` writes the `<html>` attributes.
- Settings shows "Following this device (on/off)" and a "Use the device setting" button once a
  value has been chosen (`src/features/settings/DisplaySettings.tsx`).
- The CSS `prefers-reduced-motion` rules only cover the moment before the app starts. Each one is
  guarded with `:root:not([data-reduced-motion='false'])`, so a grown-up who turns "Less movement"
  off on a device that asks for it really gets animations back. New reduced-motion CSS must follow
  the same pattern (a unit test checks the shared stylesheets).
- OpenDyslexic (SIL Open Font Licence 1.1, `@fontsource/opendyslexic`) is loaded with a dynamic
  import the first time the option is on (`src/app/dyslexia-font.ts`), so nobody else downloads
  it. Fonts are not listed on the Credits page (Nunito is not either); the OFL does not require it.
- The 3D viewer and other JavaScript animations read `useReducedMotion()`.

## Structure

- Every page has a skip link, a `<header>` with the "Main" `<nav>` (behind a Menu button on narrow
  screens, with `aria-expanded`; Escape closes it), one `<main id="main">`, and a `<footer>` whose
  buttons open the changelog and the policies in a native modal `<dialog>` (ADR 0006).
- Every page has its own `document.title` from its route's `handle` (`src/app/page-title.ts`), and
  the new title is announced in a polite live region after moving to another page.
- The footer is pinned only when the screen has room, and publishes `--site-footer-height`, which
  `scroll-padding-bottom` and any bottom-fixed element must use, so nothing focused hides behind it
  (WCAG 2.4.11).
- Every page has exactly one `<h1>` and never skips a heading level. Games and quizzes move focus to
  their `<h1>` (or feedback) as the screen changes; those headings have `tabIndex={-1}` and no focus
  ring, because they are not controls.
- Lists of facts use `<dl>`/`<ul>`; a `<dl>` group may only hold `<dt>` and `<dd>`, so read-aloud
  buttons in Quick facts sit in their own `<dd>`.

## Pictures and sound

- Every `<img>` has an `alt`. Content pictures take theirs from the data (`image.alt`,
  `footprint.alt`, question pictures), which the schema requires to be non-empty.
- `alt=""` is used only where text right next to the picture already names it (card links,
  stickers, game cards). `src/app/a11y.test.tsx` checks both rules on every page.
- Name recordings always show the phonetic spelling next to the name (`PronounceName`).
- Read-aloud buttons sit beside facts, quiz questions and "About the science" sections. They use
  the chosen Piper voice, spoken on the device (ADR 0007), or else only on-device voices, and say
  so when there are none. The first time a voice reads, the button shows its download progress.
- Volcano Maker's sounds (rumble, bubbling and boom) show as captions under the 3D view, stop on
  Pause and follow the Mute setting. A live description says what the Volcano looks like and
  what it is doing, once the sliders settle, so screen-reader users hear the changes. Made-up
  lava colours (blue, green, purple) carry an Honesty note.
- Creature sounds (roars, footsteps) show a caption and an Honesty label (owned by the sound work in
  #95).

## Keyboard

- Focus rings: `:focus-visible` draws a 3px ring in `--color-focus` everywhere; nothing removes it
  from a control.
- Drag and drop: every draggable piece is a `<button>`, and every game also accepts "tap the piece,
  then tap where it goes", which works with Enter/Space (`src/features/games/drag.ts`). The unit
  test checks that each game's draggable pieces are buttons while playing.
- The timeline bar has a range input; the 3D viewer orbits with the arrow keys and zooms with +/-.
- Volcano Maker: the option tabs follow the ARIA tabs pattern (arrow keys, Home and End), every
  setting is a labelled slider, switch or button with a spoken value, and the 3D view orbits and
  zooms with the keyboard like the Creature viewer. Without WebGL2 it shows fact cards for the six
  kinds of volcano instead. With reduced motion the lava flows slowly, nothing is thrown out and
  the ash plume stays still.
- "About the science" sections are focus targets, so following an Honesty link moves focus to the
  right section (the page scrolls itself once it has rendered, after the scroll to the top that
  every new page gets).

## How it is tested

| Check | Where |
|---|---|
| axe (no serious or critical), one `<h1>`, heading order, landmarks, alt text on 32 routes at both Levels, and every game while playing | `src/app/a11y.test.tsx` (jsdom, no colour contrast) |
| WCAG AA colour contrast of every token pair, normal and high contrast | `src/styles/contrast.test.ts` |
| Device-following settings, the CSS guards, the dyslexia font | `src/hooks/useReducedMotion.test.tsx` |
| Alt text and phonetic names in all JSON content | `src/data/text-alternatives.test.ts` |
| axe in Chromium (WCAG 2.2 A and AA, including contrast) on Home, Browse, a Creature, both quizzes, the Games hub, a game while playing, Settings past the Parent gate, About the science and Credits; high contrast and Easy; keyboard-only flows; a footer dialog; focus never hidden behind the pinned footer | `tests/e2e/a11y.spec.ts` |

## Findings and fixes in #99

- Creature page Quick facts: the read-aloud button was a direct child of a `<dl>` group (axe
  `definition-list`, serious). Moved into its own `<dd>`.
- Reduced motion: switching "Less movement" off did not bring animations back on a device asking
  for reduced motion, because the media query still matched. The media queries in `tokens.css`,
  `base.css` and the Skeleton game now step aside when `data-reduced-motion="false"`.
- Added the dyslexia-friendly font option.
- Added a `<footer>` landmark with a link to "About the science".
- Honesty labels now link to the matching section of "About the science", with the topic in the
  link's accessible name so several links on one page are distinguishable.
- No missing alt text, skipped headings or extra `<h1>`s were found on the routes checked.
