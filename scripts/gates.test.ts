// @vitest-environment node
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  AR_LIMITS,
  arFileProblems,
  checkArScale,
  glbJson,
  HERO_TAG,
  TABLE_TOP_LENGTH_M,
  UNSUPPORTED_AR_EXTENSIONS,
} from './lib/ar-scale.ts';
import { formatError, validateContent } from './lib/content.ts';
import { checkCredits, creditReportOk } from './lib/credits.ts';
import {
  checkLazyVolcanoCode,
  findUndocumentedUsdz,
  measureDist,
  measureVolcanoAssets,
  summaryMarkdown,
  MB,
  VOLCANO_PAGE_MARKER,
} from './lib/size-budget.ts';

const fixtures = resolve('tests/fixtures');
const runScript = (script: string, ...args: string[]) =>
  spawnSync(process.execPath, ['--import', 'tsx', `scripts/${script}`, ...args], {
    encoding: 'utf8',
  });

describe('gate 1: content validation', () => {
  it('passes on the real content', () => {
    const { errors, content } = validateContent(resolve('src/data'));
    expect(errors.map(formatError)).toEqual([]);
    expect(content.creatures.map(({ creature }) => creature.id)).toContain('tyrannosaurus-rex');
  });

  it('names the file, entry id and failing field for invalid content', () => {
    const { errors } = validateContent(join(fixtures, 'invalid-content/data'));
    const messages = errors.map(formatError);
    expect(messages).toContainEqual(
      expect.stringMatching(/creatures\/bad-rex\.json \[bad-rex\] group: /),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/creatures\/bad-rex\.json \[bad-rex\] size\.lengthM: /),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/creatures\/bad-rex\.json \[bad-rex\] meaning: /),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/questions\.json \[q-fixture\] easy\.answer: answer must be one/),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(
        /\[bad-rex\] paint\.parts\[0\]\.boxes\[0\]\.max: min must not be greater/,
      ),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/\[bad-rex\] paint\.parts\[1\]\.id: duplicate paint part id "head"/),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/\[bad-rex\] paint\.parts: exactly one part must have no boxes/),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/orphan-rex\.json \[orphan-rex\] period: "Jurassic Park"/),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/\[q-wrong-count\] optionPictures: needs one picture per easy option/),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/\[q-wrong-count\] expert\.answer: must be in the same position/),
    );
  });

  it('checks that every question picture exists and has a Credit that lists it (Q2)', () => {
    const data = join(fixtures, 'picture-questions/data');
    const { errors } = validateContent(
      data,
      process.cwd(),
      join(fixtures, 'picture-questions/public'),
    );
    const messages = errors.map(formatError);
    expect(messages).toContainEqual(
      expect.stringMatching(/\[q-no-credit\] picture\.credit: Credit "no-such-credit" is not/),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/\[q-unlisted\] picture\.file: Credit "fixture-credit" does not list/),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/\[q-missing-file\] optionPictures\[1\]\.file: .* does not exist/),
    );
    expect(messages.filter((message) => message.includes('[q-fixture]'))).toEqual([]);
  });

  it('checks footprints and Fact or Fib statements (G3, G5, G6, G7)', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dinoverse-footprints-'));
    try {
      cpSync(join(fixtures, 'picture-questions'), dir, { recursive: true });
      const creatureFile = join(dir, 'data/creatures/credit-rex.json');
      const creature = JSON.parse(readFileSync(creatureFile, 'utf8'));
      creature.footprint = {
        file: 'images/no-such-print.svg',
        alt: 'Three narrow toes.',
        credit: 'no-such-credit',
      };
      writeFileSync(creatureFile, JSON.stringify(creature));
      const statement = (id: string, creatures: string[]) => ({
        id,
        creatures,
        fact: false,
        easy: { text: 'T. rex had wings.', explanation: 'Good thinking! It had tiny arms.' },
        expert: { text: 'T. rex could fly.', explanation: 'Good thinking! It walked.' },
      });
      writeFileSync(
        join(dir, 'data/statements.json'),
        JSON.stringify([statement('s-ok', [creature.id]), statement('s-unknown', ['unicorn'])]),
      );
      const { errors } = validateContent(join(dir, 'data'), dir, join(dir, 'public'));
      const messages = errors.map(formatError);
      expect(messages).toContainEqual(
        expect.stringMatching(/footprint\.credit: Credit "no-such-credit" is not in credits/),
      );
      expect(messages).toContainEqual(
        expect.stringMatching(/footprint\.file: public\/images\/no-such-print\.svg does not exist/),
      );
      expect(messages).toContainEqual(
        expect.stringMatching(/statements\.json \[s-unknown\] creatures\[0\]: Creature "unicorn"/),
      );
      expect(messages.filter((message) => message.includes('[s-ok]'))).toEqual([]);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('checks volcano-types.json: a missing field or an out-of-range default fails (V-M1)', () => {
    const { errors } = validateContent(join(fixtures, 'invalid-content/data'));
    const messages = errors.map(formatError);
    expect(messages).toContainEqual(
      expect.stringMatching(/volcano-types\.json \[shield\] defaults\.height: /),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/volcano-types\.json \[stratovolcano\] expert: /),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/volcano-types\.json \[cinder-cone\] defaults\.vents: /),
    );
    const { content } = validateContent(resolve('src/data'));
    expect(content.volcanoTypes.map((type) => type.id)).toEqual([
      'shield',
      'stratovolcano',
      'cinder-cone',
      'caldera',
      'lava-dome',
      'fissure',
    ]);
  });

  it('needs all six Volcano types, each once', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dinoverse-volcano-types-'));
    try {
      cpSync(join(fixtures, 'picture-questions'), dir, { recursive: true });
      const file = join(dir, 'data/volcano-types.json');
      const types = JSON.parse(readFileSync(file, 'utf8')) as unknown[];
      writeFileSync(file, JSON.stringify(types.slice(0, 5)));
      const messages = validateContent(join(dir, 'data')).errors.map(formatError);
      expect(messages).toContainEqual(
        expect.stringMatching(/volcano-types\.json .*must hold each Volcano type exactly once/),
      );
      const missing = runScript('validate-content.ts', '--data', join(dir, 'data'));
      expect(missing.status).toBe(1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('exits non-zero on the invalid fixture, which fails the pipeline', () => {
    const run = runScript('validate-content.ts', '--data', 'tests/fixtures/invalid-content/data');
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('[bad-rex] group');
    expect(run.stderr).toContain('volcano-types.json [shield] defaults.height');
  });

  it('exits zero on valid content', () => {
    const run = runScript('validate-content.ts');
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
  });
});

describe('gate 2: credit coverage', () => {
  it('passes on the real content', () => {
    const { content } = validateContent(resolve('src/data'));
    const report = checkCredits(resolve('public'), content);
    expect(report).toEqual({ uncredited: [], unresolved: [], missingFiles: [], unprintable: [] });
  });

  it('lists every uncredited file and unknown credit id', () => {
    const { content } = validateContent(join(fixtures, 'uncredited/data'));
    const report = checkCredits(join(fixtures, 'uncredited/public'), content);
    expect(creditReportOk(report)).toBe(false);
    expect(report.uncredited).toEqual(['audio/names/stray.mp3', 'images/stray-photo.svg']);
    expect(report.unresolved).toEqual([
      { creature: 'credit-rex', field: 'models.life.credit', credit: 'nope' },
    ]);
  });

  it('fails the CLI and prints each uncredited file', () => {
    const run = runScript(
      'check-credits.ts',
      '--data',
      'tests/fixtures/uncredited/data',
      '--public',
      'tests/fixtures/uncredited/public',
    );
    expect(run.status).toBe(1);
    expect(run.stderr).toContain('public/audio/names/stray.mp3');
    expect(run.stderr).toContain('public/images/stray-photo.svg');
  });
});

describe('gate 3: AR scale check', () => {
  it('passes the real AR models', async () => {
    const { content } = validateContent(resolve('src/data'));
    const results = await checkArScale(resolve('public'), content);
    expect(results.length).toBeGreaterThan(0);
    expect(results.flatMap((result) => result.problems)).toEqual([]);
  });

  it('puts every real AR model at about 60 cm at Table-top size (#87, AR7)', async () => {
    const { content } = validateContent(resolve('src/data'));
    const results = await checkArScale(resolve('public'), content);
    for (const result of results) {
      const overridden = content.creatures.find((c) => c.creature.id === result.creature)!.creature
        .ar?.[result.view]?.tableTopScale;
      if (overridden || result.expectedM <= TABLE_TOP_LENGTH_M) continue;
      // The scale comes from the recorded length, and the GLB is within ±5% of it.
      expect(result.tableTopM, `${result.creature} (${result.view})`).toBeGreaterThan(0.57);
      expect(result.tableTopM, `${result.creature} (${result.view})`).toBeLessThan(0.63);
    }
    const rex = results.find((r) => r.creature === 'tyrannosaurus-rex' && r.view === 'life')!;
    expect(rex.tableTopM).toBeCloseTo(0.6, 2);
  });

  it('passes a model within ±5% and fails one outside it or off the floor', async () => {
    const { content } = validateContent(join(fixtures, 'ar/data'));
    const results = await checkArScale(join(fixtures, 'ar/public'), content);
    const byId = Object.fromEntries(results.map((result) => [result.creature, result]));

    expect(byId['ar-pass']!.problems).toEqual([]);
    expect(byId['ar-pass']!.differencePct).toBeCloseTo(2, 1);

    expect(byId['ar-too-long']!.measuredM).toBeCloseTo(12, 2);
    expect(byId['ar-too-long']!.problems).toEqual([expect.stringContaining('+20.0%, allowed ±5%')]);

    expect(byId['ar-floating']!.problems).toEqual([expect.stringContaining('not on the floor')]);
  });

  it('gives every Hero set Creature a Life AR model that suits phones and platform viewers (#92)', async () => {
    const { content } = validateContent(resolve('src/data'));
    const heroes = content.creatures.filter(({ creature }) => creature.tags.includes(HERO_TAG));
    expect(heroes).toHaveLength(10);
    const results = await checkArScale(resolve('public'), content);
    for (const { creature } of heroes) {
      const life = results.find((r) => r.creature === creature.id && r.view === 'life');
      expect(life?.file, creature.id).toMatch(/^models\/ar\/.+-ar\.glb$/);
    }
    for (const result of results) {
      const label = `${result.creature} (${result.view})`;
      expect(result.bytes, label).toBeLessThan(AR_LIMITS.maxBytes);
      expect(result.triangles, label).toBeGreaterThan(0);
      expect(result.triangles, label).toBeLessThanOrEqual(AR_LIMITS.maxTriangles);
      expect(result.extensions, label).toEqual([]);
    }
  });

  it('fails a Hero set Creature with no Life AR model (#92)', async () => {
    const { content } = validateContent(join(fixtures, 'ar/data'));
    const [first] = content.creatures;
    const hero = { ...first!.creature, id: 'hero-no-ar', tags: [HERO_TAG], ar: undefined };
    const results = await checkArScale(join(fixtures, 'ar/public'), {
      ...content,
      creatures: [{ file: 'creatures/hero-no-ar.json', creature: hero }],
    });
    expect(results).toEqual([
      expect.objectContaining({
        creature: 'hero-no-ar',
        problems: ['is in the Hero set but has no ar.life AR model'],
      }),
    ]);
  });

  it('fails an AR file that is too big, has too many triangles or uses unreadable compression (#92)', async () => {
    const { content } = validateContent(join(fixtures, 'ar/data'));
    const tight = await checkArScale(join(fixtures, 'ar/public'), content, {
      maxBytes: 100,
      maxTriangles: 1,
    });
    const pass = tight.find((r) => r.creature === 'ar-pass')!;
    expect(pass.problems).toEqual([
      expect.stringMatching(/MB, over the 0\.0001 MB AR limit/),
      expect.stringMatching(/triangles, over the 1 AR limit/),
    ]);

    // The same model, but saying it uses Draco compression.
    const publicDir = mkdtempSync(join(tmpdir(), 'dinoverse-ar-'));
    try {
      cpSync(join(fixtures, 'ar/public'), publicDir, { recursive: true });
      const file = join(publicDir, 'models/ar/ar-pass-ar.glb');
      writeFileSync(file, withExtensionsUsed(readFileSync(file), ['KHR_draco_mesh_compression']));
      const results = await checkArScale(publicDir, content);
      const draco = results.find((r) => r.creature === 'ar-pass')!;
      expect(draco.extensions).toEqual(['KHR_draco_mesh_compression']);
      expect(draco.problems).toEqual([
        expect.stringContaining(
          "uses KHR_draco_mesh_compression, which platform AR viewers can't read",
        ),
      ]);
    } finally {
      rmSync(publicDir, { recursive: true, force: true });
    }
  });

  it('knows which extensions platform viewers can’t read', () => {
    for (const name of [
      'KHR_draco_mesh_compression',
      'EXT_meshopt_compression',
      'KHR_texture_basisu',
      'EXT_texture_webp',
      'KHR_mesh_quantization',
    ]) {
      expect(UNSUPPORTED_AR_EXTENSIONS).toContain(name);
      expect(arFileProblems({ bytes: 1, triangles: 1, extensions: [name] })).toHaveLength(1);
    }
    expect(
      arFileProblems({ bytes: 1, triangles: 1, extensions: ['KHR_materials_emissive_strength'] }),
    ).toEqual([]);
  });

  it('prints the Creature id, expected and measured length and difference', () => {
    const run = runScript(
      'check-ar-scale.ts',
      '--data',
      'tests/fixtures/ar/data',
      '--public',
      'tests/fixtures/ar/public',
    );
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(
      /ar-too-long \(life\): expected 10 m, measured 12\.00 m, difference 20\.0%/,
    );
  });
});

describe('gate 4: Volcano Maker budget and lazy loading (ADR 0008)', () => {
  const dist = mkdtempSync(join(tmpdir(), 'dinoverse-volcano-dist-'));
  afterAll(() => rmSync(dist, { recursive: true, force: true }));
  mkdirSync(join(dist, 'assets'), { recursive: true });
  mkdirSync(join(dist, 'images', 'volcano'), { recursive: true });
  mkdirSync(join(dist, 'audio', 'volcano'), { recursive: true });
  writeFileSync(join(dist, 'images', 'volcano', 'basalt-color-2k.webp'), Buffer.alloc(3000));
  writeFileSync(join(dist, 'audio', 'volcano', 'boom.mp3'), Buffer.alloc(500));
  writeFileSync(join(dist, 'images', 'other.webp'), Buffer.alloc(9000));
  const page = (entry: string) =>
    writeFileSync(
      join(dist, 'index.html'),
      `<script type="module" crossorigin src="/dinoverse/assets/${entry}"></script>` +
        '<link rel="modulepreload" crossorigin href="/dinoverse/assets/vendor.js">',
    );
  writeFileSync(join(dist, 'assets', 'index.js'), 'import("./VolcanoMakerPage.js")');
  writeFileSync(join(dist, 'assets', 'vendor.js'), 'export const react = 1');
  writeFileSync(join(dist, 'assets', 'VolcanoMakerPage.js'), `const id = "${VOLCANO_PAGE_MARKER}"`);

  it("measures only Volcano Maker's own assets", () => {
    expect(measureVolcanoAssets(dist)).toBe(3500);
    expect(measureVolcanoAssets(resolve('public'))).toBeLessThan(15 * MB);
  });

  it('passes when the page code is only in a lazy chunk', () => {
    page('index.js');
    expect(checkLazyVolcanoCode(dist)).toEqual({ eager: [], found: true });
  });

  it('fails when the home page loads the page code straight away', () => {
    page('VolcanoMakerPage.js');
    expect(checkLazyVolcanoCode(dist)).toEqual({
      eager: ['assets/VolcanoMakerPage.js'],
      found: true,
    });
    const run = runScript('check-size-budget.ts', '--dist', dist);
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('::error title=Volcano Maker not lazy::');
  });
});

describe('gate 4: published size budget', () => {
  const dist = mkdtempSync(join(tmpdir(), 'dinoverse-dist-'));
  afterAll(() => rmSync(dist, { recursive: true, force: true }));
  mkdirSync(join(dist, 'models'), { recursive: true });
  for (let i = 0; i < 12; i++) {
    writeFileSync(join(dist, 'models', `model-${i}.glb`), Buffer.alloc((i + 1) * 1000));
  }

  it('is ok under the warning line', () => {
    expect(measureDist(dist).status).toBe('ok');
  });

  it('warns at the warning line and fails at the failure line', () => {
    const total = measureDist(dist).totalBytes / MB;
    expect(measureDist(dist, { warnMb: total, failMb: total * 2 }).status).toBe('warn');
    expect(measureDist(dist, { warnMb: total / 2, failMb: total }).status).toBe('fail');
  });

  it('lists the 10 largest files in the summary', () => {
    const report = measureDist(dist);
    expect(report.largest).toHaveLength(10);
    expect(report.largest[0]).toEqual({ file: 'models/model-11.glb', bytes: 12000 });
    expect(summaryMarkdown(report)).toContain('| `models/model-11.glb` | 0.01 MB |');
  });

  it('emits a warning annotation but exits 0 at the warning line', () => {
    const run = runScript('check-size-budget.ts', '--dist', dist, '--warn-mb', '0.01');
    expect(run.status).toBe(0);
    expect(run.stdout).toContain('::warning title=Size budget warning::');
  });

  it('emits an error annotation and exits 1 at the failure line', () => {
    const run = runScript(
      'check-size-budget.ts',
      '--dist',
      dist,
      '--warn-mb',
      '0.01',
      '--fail-mb',
      '0.05',
    );
    expect(run.status).toBe(1);
    expect(run.stdout).toContain('::error title=Size budget exceeded::');
  });

  it('fails on USDZ files without a documented exception', () => {
    const files = [
      'public/models/ar/t-rex.usdz',
      'public/models/ar/rex.glb',
      'public/models/x.USDZ',
    ];
    expect(findUndocumentedUsdz(files, [])).toEqual([
      'public/models/ar/t-rex.usdz',
      'public/models/x.USDZ',
    ]);
    expect(
      findUndocumentedUsdz(files, [
        { file: 'public/models/ar/t-rex.usdz', reason: 'On-device conversion lost the texture.' },
        { file: 'public/models/x.USDZ', reason: '' },
      ]),
    ).toEqual(['public/models/x.USDZ']);
  });
});

/** A copy of a GLB whose JSON says it uses the given extensions (for the AR file gate). */
function withExtensionsUsed(glb: Buffer, extensions: string[]): Buffer {
  const json = { ...glbJson(new Uint8Array(glb)), extensionsUsed: extensions };
  const jsonLength = glb.readUInt32LE(12);
  const rest = glb.subarray(20 + jsonLength);
  let text = Buffer.from(JSON.stringify(json));
  if (text.length % 4) text = Buffer.concat([text, Buffer.alloc(4 - (text.length % 4), 0x20)]);
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + text.length + rest.length, 8);
  header.writeUInt32LE(text.length, 12);
  header.writeUInt32LE(0x4e4f534a, 16);
  return Buffer.concat([header, text, rest]);
}
