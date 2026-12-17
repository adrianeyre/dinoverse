# Static site on public GitHub Pages, with all state in the browser

Dinoverse is a static site with no backend, built and deployed by GitHub Actions to GitHub Pages from a **public** `dinoverse` repository. Pages and Actions are free only for public repositories on a free account, and the original private repo could neither publish Pages nor afford Actions minutes. With no server, there are no accounts, no analytics and no stored child data, which is the core safety promise.

All child state (name, Level, progress, Stickers, Badges, creations, settings) lives in one **versioned** saved-state object in `localStorage`, managed by Zustand `persist`. Migrations run on load, and the same versioned JSON is used for progress export and import (R5), so a backup made on an old version can still be restored.

## Consequences

- Because the repo is public, no personal details (the child's name, "A Child" height) may be committed. They are entered at runtime behind the Parent gate.
- Routing uses a hash router so deep links (including the AR QR handoff) work on Pages without `404.html` workarounds.
  - Superseded by [ADR 0009](0009-path-routing-with-prerendered-pages-for-seo.md): routing now uses real paths, with a prerendered page per route and a `404.html` that boots the app.
- Cloud sync, multi-device progress and multiplayer cannot be added without revisiting this decision.
