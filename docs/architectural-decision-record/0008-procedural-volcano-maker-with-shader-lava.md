# Volcano Maker: procedural, seeded volcanoes with shader lava, saved as parameters

December 2026, for C8 (Volcano Maker).

The child builds a **Volcano** from a **Volcano type** (shield, stratovolcano, cinder cone, caldera, lava dome or fissure), then changes its shape, rock, lava, eruption style and setting. Every change shows live on a high-quality 3D model, and the lava flows.

We **generate the volcano's mesh in three.js from parameters**, instead of shipping a modelled GLB for each type. A heightfield is built from the type's profile (height, slope, crater width and depth, number of vents), then given ridges, gullies and seeded noise. It is textured with CC0 PBR rock materials (colour, normal and roughness maps) blended by slope and height, with an optional snow cap. Setting props (trees, ferns, rocks, ice) are a few CC0 low-poly GLBs with Credits, like every other asset.

**Lava is a GPU shader, not a simulation.** Channels are traced downhill over the generated surface from each vent. Lava is drawn along them with a scrolling crust-and-cracks texture that cools from bright yellow to dark crust as it travels, with a pool in the crater and an emissive glow that lights the slopes. "How runny" sets the speed and how far the lava reaches. Fountains, ash and lava bombs are instanced particles, capped by the performance mode.

**A saved Volcano is its parameters and a noise seed**, a few hundred bytes in the versioned saved state (ADR 0001), never a mesh. The generator is deterministic, so the same parameters and seed always rebuild the same mountain.

## Considered options

- **A modelled GLB per Volcano type** (Sketchfab or Blender): could look richer per type, but there are few free, well-licensed volcano models. Options could not combine (a snowy shield with three vents), every type costs several MB of the size budget (ADR 0002), and the lava would still need custom work.
- **A fluid simulation for lava** (SPH or a grid on the GPU): the most realistic, but far too heavy for the minimum device (the Galaxy Tab A9 at 30 fps), and hard to make deterministic.
- **Particle-only lava**: cheap, but it looks like blobs, not a flow.

## Consequences

- Visual quality depends on our generator and shaders, not on an artist's model, so a person judges it on real devices (a HITL issue) rather than CI pixel snapshots, which are flaky with WebGL.
- Changing the generator changes the shape of every saved Volcano. A generator change that would alter saved Volcanoes needs a `generatorVersion` in the saved parameters and a saved-state migration.
- Quality tiers follow the viewer's performance modes: on desktop about 250k triangles, 2K textures, shadows and bloom at 60 fps; on the Galaxy Tab A9 about 60k triangles, 1K textures and no bloom at 30 fps or more.
- Volcano Maker's own assets (textures, props, sounds) stay within **15 MB**, and its code loads only on its route.
- No camera shake, for anyone. Under `prefers-reduced-motion` the lava flows slowly, with no particle bursts, and Erupt/Pause is always shown.
- AR placement and 3D-print export of a Volcano are deferred (PRD §19). Both would need a mesh exported from the generator, which is possible later because the generator is deterministic.
