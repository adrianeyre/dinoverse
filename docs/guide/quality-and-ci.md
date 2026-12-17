# Quality and CI

[Back to the README](../../README.md)

The checks that keep Dinoverse working, accessible, honest about its licences and small enough for GitHub Pages. Every one of them runs on every pull request, and the site only deploys when they all pass. Run them locally before you push ([ADR 0005](../architectural-decision-record/0005-content-as-validated-json-with-ci-gates.md)).

## Code checks

| Command | What it does |
| --- | --- |
| `npm run lint` | ESLint and Prettier. Prettier checks Markdown too, so run `npm run format` after editing docs. |
| `npm run typecheck` | TypeScript in strict mode. |
| `npm test` | Vitest and React Testing Library unit and component tests (`src/**/*.test.{ts,tsx}` and `scripts/**/*.test.ts`), in jsdom. |
| `npm run test:e2e` | Playwright end-to-end tests in `tests/e2e/` against the built site (run `npm run build` first). |

The end-to-end tests run in Chromium against `npm run preview` on port 3225, with software WebGL (SwiftShader) so the 3D viewer renders headless. They cover the main journeys, the viewer, AR, sound, backups, the games, printing, Volcano Maker, the Skeleton explorer and automated accessibility checks with axe-core, including the WCAG 2.2 rules.

## Content gates

| Command | Gate | What it checks |
| --- | --- | --- |
| `npm run validate:content` | 1 | Every content file matches the schema in `src/data/schema.ts`. |
| `npm run check:credits` | 2 | Every file in `public/models`, `public/audio` and `public/images` has a Credit in `src/data/credits.json`. |
| `npm run check:ar-scale` | 3 | Every AR model is within ±5% of its Creature's recorded length, with its feet on the floor. |
| `npm run check:size` | 4 | The built site warns at 700 MB and fails at 900 MB, and lists the 10 largest files; no USDZ is committed without a documented exception in [`docs/usdz-exceptions.json`](../usdz-exceptions.json); Volcano Maker's own assets stay under 15 MB and its code is lazy-loaded. Run it after `npm run build`. |
| `npm run check:print` | 5 | Every 3D-print file is one solid, watertight, manifold shell. |
| `npm run check:audio` | 6 | Every file under `public/audio/` is under 200 KB (name recordings under 100 KB) and has a Credit that is CC0 or marked as self-made. |

`npm run check:gates` runs gates 1, 2, 3, 5 and 6 in one go. Gate 4 needs a build. The gate scripts have their own tests with committed fixtures in `tests/fixtures/`; `npx tsx scripts/generate-test-fixtures.ts` regenerates them.

## GitHub Actions

[`.github/workflows/ci-deploy.yml`](../../.github/workflows/ci-deploy.yml) runs on every pull request, every push to `main` and by hand. One job, on Ubuntu with the Node version from `.nvmrc`, runs in order:

1. Install with `npm ci`.
2. Lint and formatting.
3. Type-check.
4. Gates 1, 2, 3, 5 and 6.
5. Unit and component tests.
6. Build.
7. Gate 4, the published size budget.
8. Install Playwright's Chromium and run the end-to-end tests. If they fail, the Playwright report is uploaded for 7 days.

It checks out the full history without old file contents, so the sitemap's dates come from git.

### The deploy rule

On a push to `main`, and only if every step above passes, a second job deploys `dist/` to GitHub Pages. Pull requests run the same checks without deploying, and a newer push to a pull request cancels the older run.

## Other quality records

- [Performance measurements](../performance.md): frame rates from `npm run measure:fps`, and how the viewer stays fast.
- [Accessibility](../accessibility.md): how each page meets WCAG 2.2 Level AA.
- [AR device test matrix](../ar-device-matrix.md): AR checked on real devices.
- [`DESIGN.md`](../../DESIGN.md) ends with a checklist for checking a UI change.
