# Content as version-controlled JSON, enforced by CI gates

All content (Creatures, questions, Badges, periods, regions, Credits) is JSON committed to the repo, typed by a TypeScript schema. There is no CMS and no database. Adding a Creature means adding one entry and its model files. Because there is no review step between commit and the live site, CI must pass every gate below before Pages deploys:

1. **Schema validation**: every entry is complete and well-typed.
2. **Credit coverage**: every model, audio file and image has a Credit entry.
3. **AR scale check**: each AR GLB's bounding-box length is within **±5%** of the Creature's `size.lengthM`. USDZ is generated on the device ([ADR 0002](./0002-models-in-repo-under-a-size-budget.md)), so only the GLB is checked.
4. **Published size budget**: warns at 700 MB and fails at 900 MB.
5. **3D-print check** (added for C6, #85): every 3D-print file is a binary STL that forms one solid, watertight, manifold shell with outward normals, at a sensible print size. Credit coverage also checks that each print file's model Credit has `print3d: true`.

**Amendment (December 2026, C8 Volcano Maker):** the six Volcano types (name, Easy and Expert facts, a real example and default parameters) are content too, in `src/data/volcano-types.json`. Gate 1 validates it with the same schema approach, and gate 2 covers Volcano Maker's textures, props and sounds. See [ADR 0008](./0008-procedural-volcano-maker-with-shader-lava.md).

The CI scale check is unusual. It exists because a wrong-sized dinosaur in AR silently teaches the wrong thing, and true scale is a core promise of the AR feature.
