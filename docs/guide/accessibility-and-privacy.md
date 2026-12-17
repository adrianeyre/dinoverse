# Accessibility and privacy

[Back to the README](../../README.md)

Dinoverse is for children, so it has to work for every child and keep every child safe. It is built to meet WCAG 2.2 Level AA, and it collects nothing: no accounts, no ads, no analytics and no tracking. This page summarises both promises and points to the detail.

## Accessibility

The full record, with every rule and how it is tested, is in [Accessibility](../accessibility.md). The site's own Accessibility Statement is in `src/content/legal/accessibility.md` and opens from the footer.

### Settings for every child

- **Level:** Easy or Expert changes fact wording, quiz questions and game timers.
- **High contrast** and **Less movement** follow the device's own settings until a grown-up chooses otherwise.
- **Dyslexia-friendly letters** (OpenDyslexic), loaded only when turned on.
- **Read-aloud** beside facts, quiz questions and About the science, in a choice of six on-device voices and speeds.
- **Sound** has one mute and one volume for everything, and every sound has a caption.

### How it is built

- Every page has a skip link, one `<main>`, exactly one `<h1>`, no skipped heading levels and its own title, which is announced after moving to another page.
- Everything works with a keyboard. Focus rings are never removed. The 3D viewer orbits with the arrow keys and zooms with + and −. Every drag-and-drop game also accepts "tap the piece, then tap where it goes".
- The world map's country tooltip is a visual extra; the list of continent buttons beside the map is the accessible route (focusing one also highlights its continent on the map), and Escape hides the tooltip (WCAG 1.4.13). Nothing is drawn over the map itself.
- Every content picture has alt text from the data; decorative pictures, such as the valley backdrop, are hidden from assistive technology.
- Colour pairs are checked at 4.5:1 for text and 3:1 for everything else by `src/styles/contrast.test.ts`.
- Without WebGL, Creatures and volcanoes are shown as pictures and fact cards instead of in 3D.
- Automated checks run axe-core, including the WCAG 2.2 rules, across the site's pages in the end-to-end tests. The design rules in [`DESIGN.md`](../../DESIGN.md) include an accessibility section.

## Privacy and safety

### The promises

- **No ads, no accounts, no analytics and no tracking.** Dinoverse sets no cookies.
- **Nothing leaves the device.** Settings, progress and everything a child makes are saved in the browser's `localStorage`, on that device only. A grown-up can save it to a file, load it back or reset it from Settings. See [Architecture](architecture.md#saved-state).
- **No third-party requests,** apart from two documented exceptions: the footer's link to the source on GitHub, and the one-time, anonymous download of a read-aloud voice from Hugging Face, which sends nothing about the child ([ADR 0004](../architectural-decision-record/0004-on-device-only-speech-and-no-third-party-requests.md), [ADR 0007](../architectural-decision-record/0007-piper-read-aloud-voices-and-habitat-backdrops.md)).
- **The Parent gate** guards Settings, the Question bank, resetting progress, a child's name and every outbound link. Its unlock lasts for one visit only.
- **Honesty labels** say when a detail is uncertain or reconstructed, such as a Creature's colour or sound, and link to About the science.

The site's Privacy Policy, Terms and Conditions and Cookie Policy are Markdown in `src/content/legal/` and open from the footer. Update their "Last updated" date when you change them.

### Rules for the public repository

The repository is public ([ADR 0001](../architectural-decision-record/0001-static-site-on-public-github-pages.md)), so:

- **Never commit personal details,** such as a child's name, a photo or family measurements. They are typed in at runtime and stay in the browser.
- **Never commit secrets** or anything tied to one person's computer.
- **Credit every asset** with its licence, author and source, and use only CC0 or CC BY material (or our own); see [Content and assets](content-and-assets.md#credits-and-licences).
- **Keep it self-hosted:** no CDNs, embeds or remote fonts, so the site never sends a request a child did not ask for.
