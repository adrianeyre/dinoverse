# react-three-fiber viewer, with `<model-viewer>` used only to launch AR

The main interactive 3D viewer is built with react-three-fiber, because it needs custom controls, Hotspots, the Life/Fossil toggle, games and size comparison. AR is launched through Google's `<model-viewer>`, which hands off to the platform's own viewers: Scene Viewer or WebXR on Android, and AR Quick Look on iOS. This means two three.js-based stacks ship side by side. We accept that because `<model-viewer>` is bundled (not loaded from a CDN) and lazy-loaded only when the child taps an AR button, and it gives AR on iPhone, which WebXR cannot.

## Considered options

- **Custom WebXR with `@react-three/xr`**: one runtime and richer in-AR UI (multiple Creatures, an in-AR Life/Fossil switch), but Android-only and much more work. Recorded under "Future ideas" (AR Park, in-AR overlay) and not committed to.
- **`<model-viewer>` for everything**: too limited for the custom viewer and games.

## Consequences

- In-AR features are limited to what Scene Viewer and Quick Look offer: place, move, rotate, scale and photograph.
- The platform viewers are system apps. The handoff must be tested so the child can only return to Dinoverse.
