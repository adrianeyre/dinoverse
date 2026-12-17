# Accessibility Statement

_Last reviewed: 14 December 2026_

## Conformance status

Dinoverse is built to meet the **Web Content Accessibility Guidelines (WCAG) 2.2 at Level AA**.

## What we have done

- **Keyboard access**: every link, button, game and dialog works with a keyboard alone, with a clear focus outline that is never hidden behind the footer or other content. A "Skip to content" link starts every page.
- **Drag and drop has an alternative**: every game piece you can drag can also be tapped, then tapped where it goes, or moved with Enter and Space.
- **The 3D viewer**: turn a Creature with the arrow keys and zoom with + and −. Everything the 3D view shows is also described in words on the page.
- **Screen readers**: every page has its own title, one main heading and labelled landmarks, and the new page's title is announced when you move between pages. Every control has a name, and quiz and game results are announced.
- **Read-aloud**: facts, questions and the science pages can be read aloud in a choice of six voices (British, American or Irish English, male or female), spoken on your device, and Creature names have recorded pronunciations.
- **Colour and contrast**: text has at least 4.5:1 contrast with its background, and controls, icons and focus outlines at least 3:1. Nothing is shown by colour alone. A high-contrast theme follows your device's setting, or can be switched on in Settings, and Windows Contrast Themes are respected.
- **Motion**: animations are short, and switched off when your device asks for less motion, or with "Less movement" in Settings. Nothing flashes.
- **Reading**: a dyslexia-friendly font can be switched on in Settings, and an Easy level uses shorter, simpler words.
- **Zoom and reflow**: pages reflow on narrow screens and when zoomed to 400%, and text spacing can be changed without losing content.
- **Target sizes**: every button and link is at least 48 by 48 pixels, apart from links inside sentences.
- **Checked automatically**: every page is checked with the axe-core accessibility engine against WCAG 2.2 A and AA, in the normal and high-contrast themes, and keyboard use is checked in a real browser.

## Known limitations

- The 3D viewer and AR need WebGL and a device that supports AR. Without them, Dinoverse shows a picture of the Creature instead, and every fact, quiz and game still works.
- AR itself happens in your device's own AR app, so its accessibility depends on that app.

## Feedback

If something is hard to use, please [open an issue on GitHub](https://github.com/adrianeyre/dinoverse/issues) saying what you were trying to do, and with which browser and assistive technology. We aim to reply within 5 working days.
