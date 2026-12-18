# 3D models live in the repo under a published-size budget

GitHub Pages caps a published site at about 1 GB, and a full roster could reach that: 30 Creatures × (Life and Fossil GLB plus AR GLB and USDZ) comes to about 900 MB. We keep models committed to the repo as normal files (no Git LFS) and enforce strict per-model budgets. We also **do not commit USDZ files**: `<model-viewer>` generates USDZ on iOS from the AR GLB, which roughly halves AR storage.

A CI check measures the total published size. It warns at 700 MB and fails at 900 MB. When the warning first fires, heavy models move to separate free hosting (for example GitHub Releases or Cloudflare R2), with Credits and licence terms still met.

## Considered options

- **Git LFS**: rejected for now. Pages does not serve LFS files unless the workflow checks them out, LFS has its own bandwidth quota, and it does not raise the 1 GB site cap.
- **External hosting from day one**: rejected as premature. It adds a second deploy target and CORS setup before we need it.
- **Hand-authored USDZ**: kept as a per-Creature exception, used only when on-device conversion looks wrong on a real iPhone.
