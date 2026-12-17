/**
 * Regenerates the committed fixtures used by the CI gate tests in scripts/*.test.ts.
 * Usage: npx tsx scripts/generate-test-fixtures.ts
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { buildGlb, type Shape } from './lib/glb-builder.ts';

const ROOT = 'tests/fixtures';

const writeJson = (path: string, value: unknown) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
};
const writeBytes = (path: string, bytes: Uint8Array | string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, bytes);
};

const periods = [
  { id: 'late-cretaceous', name: 'Late Cretaceous', era: 'Mesozoic', fromMya: 100.5, toMya: 66 },
];
const regions = [{ id: 'north-america', name: 'North America' }];
const badges = [
  {
    id: 'first-quiz',
    name: 'Quiz Starter',
    icon: '❓',
    description: 'Finish your first quiz.',
    rule: { type: 'quizzes-completed', count: 1 },
  },
];

function creature(id: string, extra: Record<string, unknown> = {}) {
  return {
    id,
    name: `Testosaurus ${id}`,
    pronunciation: { text: 'TEST-oh-SAW-rus' },
    meaning: 'Test lizard',
    group: 'dinosaur',
    diet: 'carnivore',
    period: 'Late Cretaceous',
    mya: { from: 68, to: 66 },
    regions: ['North America'],
    size: { lengthM: 10, heightM: 3, weightKg: 5000 },
    stats: { speedKph: 20, biteForce: 3, armour: 1 },
    facts: { easy: ['It is a test.'], expert: ['It is a fixture used by tests.'] },
    confidence: { colour: 'unknown', sound: 'speculative' },
    image: { file: `images/${id}.svg`, alt: 'A test picture', credit: 'fixture-credit' },
    models: { life: { file: `models/${id}.glb`, credit: 'fixture-credit' } },
    hotspots: [],
    quiz: ['q-fixture'],
    tags: [],
    ...extra,
  };
}

function question(creatures: string[]) {
  const variant = { text: 'Is this a test?', options: ['Yes', 'No'], answer: 'Yes' };
  return { id: 'q-fixture', creatures, easy: variant, expert: variant, hint: 'It is.' };
}

function writeContent(dir: string, creatures: ReturnType<typeof creature>[], files: string[]) {
  rmSync(dir, { recursive: true, force: true });
  for (const entry of creatures) writeJson(join(dir, 'data/creatures', `${entry.id}.json`), entry);
  writeJson(join(dir, 'data/questions.json'), [question(creatures.map((c) => c.id))]);
  writeJson(join(dir, 'data/badges.json'), badges);
  writeJson(join(dir, 'data/periods.json'), periods);
  writeJson(join(dir, 'data/regions.json'), regions);
  writeJson(join(dir, 'data/credits.json'), [
    {
      id: 'fixture-credit',
      title: 'Test fixtures',
      author: 'Dinoverse project',
      licence: 'CC0 1.0',
      modifications: 'None.',
      selfMade: true,
      files,
    },
  ]);
}

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>\n';
const block: Shape[] = [
  { kind: 'box', center: [0, 0.5, 0], size: [1, 1, 4], color: [0.5, 0.5, 0.5] },
];

// 1. AR scale: one passing model (+2%), one too long (+20%), one floating 0.5 m above the floor.
{
  const dir = join(ROOT, 'ar');
  const ids = ['ar-pass', 'ar-too-long', 'ar-floating'];
  const files = ids.flatMap((id) => [
    `images/${id}.svg`,
    `models/${id}.glb`,
    `models/ar/${id}-ar.glb`,
  ]);
  writeContent(
    dir,
    ids.map((id) => creature(id, { ar: { life: { glb: `models/ar/${id}-ar.glb` } } })),
    files,
  );
  for (const id of ids) {
    writeBytes(join(dir, 'public/images', `${id}.svg`), svg);
    writeBytes(join(dir, 'public/models', `${id}.glb`), await buildGlb(block, { lengthM: 10 }));
  }
  writeBytes(
    join(dir, 'public/models/ar/ar-pass-ar.glb'),
    await buildGlb(block, { lengthM: 10.2 }),
  );
  writeBytes(
    join(dir, 'public/models/ar/ar-too-long-ar.glb'),
    await buildGlb(block, { lengthM: 12 }),
  );
  const floating: Shape[] = [{ ...block[0]!, center: [0, 1.0, 0] }];
  writeBytes(
    join(dir, 'public/models/ar/ar-floating-ar.glb'),
    await buildGlb(floating, { lengthM: 10, ground: false }),
  );
}

// 2. Credits: one uncredited image, one uncredited audio file and an unknown credit id.
{
  const dir = join(ROOT, 'uncredited');
  writeContent(
    dir,
    [
      creature('credit-rex', {
        models: { life: { file: 'models/credit-rex.glb', credit: 'nope' } },
      }),
    ],
    ['images/credit-rex.svg', 'models/credit-rex.glb'],
  );
  writeBytes(join(dir, 'public/images/credit-rex.svg'), svg);
  writeBytes(join(dir, 'public/models/credit-rex.glb'), await buildGlb(block, { lengthM: 10 }));
  writeBytes(join(dir, 'public/images/stray-photo.svg'), svg);
  writeBytes(join(dir, 'public/audio/names/stray.mp3'), 'not really audio');
}

// 3. Invalid content: schema and cross-reference errors.
{
  const dir = join(ROOT, 'invalid-content');
  writeContent(
    dir,
    [
      creature('good-rex'),
      creature('orphan-rex', { quiz: ['q-missing'], period: 'Jurassic Park' }),
    ],
    ['images/good-rex.svg'],
  );
  writeJson(join(dir, 'data/creatures/bad-rex.json'), {
    ...creature('bad-rex'),
    group: 'dragon',
    size: { lengthM: -1, heightM: 3, weightKg: 5000 },
    meaning: undefined,
  });
  writeJson(join(dir, 'data/questions.json'), [
    {
      ...question(['good-rex', 'bad-rex']),
      easy: { text: 'Pick one', options: ['A', 'B'], answer: 'C' },
    },
  ]);
}

// 4. Animated model for the viewer's animation controls (V11): a block with two clips, "Idle"
// (a slow turn) and "Walk" (sliding back and forth). The E2E test serves it in place of a real
// model with page.route, so it is not under public/.
{
  const io = new NodeIO();
  const doc = await io.readBinary(await buildGlb(block, { lengthM: 4, name: 'Animated' }));
  const root = doc.getRoot();
  const buffer = root.listBuffers()[0]!;
  const node = root.listNodes().find((entry) => entry.getName() === 'Animated')!;
  const accessor = (type: 'SCALAR' | 'VEC3' | 'VEC4', values: number[]) =>
    doc.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer);
  const clip = (name: string, path: 'rotation' | 'translation', values: number[]) => {
    const times = [0, 1, 2, 3, 4];
    const sampler = doc
      .createAnimationSampler()
      .setInput(accessor('SCALAR', times))
      .setOutput(accessor(path === 'rotation' ? 'VEC4' : 'VEC3', values))
      .setInterpolation('LINEAR');
    const channel = doc
      .createAnimationChannel()
      .setTargetNode(node)
      .setTargetPath(path)
      .setSampler(sampler);
    doc.createAnimation(name).addSampler(sampler).addChannel(channel);
  };
  // Quarter turns about y: quaternion (0, sin(a/2), 0, cos(a/2)).
  const turn = [0, 1, 2, 3, 4].flatMap((step) => {
    const half = (step * Math.PI) / 4;
    return [0, Math.sin(half), 0, Math.cos(half)];
  });
  clip('Idle', 'rotation', turn);
  clip('Walk', 'translation', [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, -1, 0, 0, 0]);
  writeBytes(join(ROOT, 'animated/animated-block.glb'), await io.writeBinary(doc));
}

console.log('Fixtures written to', ROOT);
