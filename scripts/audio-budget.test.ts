// @vitest-environment node
/** The audio asset rules (PRD A5, F3): small files, CC0 or self-made Credits, real files. */
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import type { Credit, Creature } from '../src/data/schema.ts';
import {
  AMBIENT_TARGET_BYTES,
  MAX_AUDIO_BYTES,
  MAX_NAME_AUDIO_BYTES,
  audioLimitFor,
  checkAudio,
  isCc0,
} from './lib/audio.ts';
import type { LoadedContent } from './lib/content.ts';
import { validateContent } from './lib/content.ts';

const publicDir = resolve('public');
const namesDir = join(publicDir, 'audio', 'names');

describe('name pronunciation audio', () => {
  it.each(readdirSync(namesDir).filter((file) => !file.startsWith('.')))(
    '%s is under 100 KB',
    (file) => {
      expect(statSync(join(namesDir, file)).size).toBeLessThan(MAX_NAME_AUDIO_BYTES);
    },
  );

  it('exists for every Creature that lists one', () => {
    const { content } = validateContent(resolve('src/data'));
    for (const { creature } of content.creatures) {
      if (creature.pronunciation.audio) {
        expect(existsSync(join(publicDir, creature.pronunciation.audio))).toBe(true);
      }
    }
  });
});

describe('the real audio files (npm run check:audio)', () => {
  const { content } = validateContent(resolve('src/data'));

  it('are all small and CC0 or self-made', () => {
    const report = checkAudio(publicDir, content);
    expect(report.problems).toEqual([]);
    expect(report.checked.length).toBeGreaterThan(0);
  });

  it('give every Creature a call and footsteps', () => {
    for (const { creature } of content.creatures) {
      expect(creature.sounds?.call, creature.id).toBeDefined();
      expect(creature.sounds?.footsteps, creature.id).toBeDefined();
    }
  });

  it('keep ambient loops near their 100 KB target', () => {
    const ambientDir = join(publicDir, 'audio', 'ambient');
    const loops = readdirSync(ambientDir).filter((file) => file.endsWith('.mp3'));
    expect(loops.length).toBeGreaterThan(0);
    for (const loop of loops) {
      expect(statSync(join(ambientDir, loop)).size, loop).toBeLessThanOrEqual(AMBIENT_TARGET_BYTES);
    }
  });

  it('passes as a script', () => {
    const run = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/check-audio.ts'], {
      encoding: 'utf8',
    });
    expect(run.stderr).toBe('');
    expect(run.status).toBe(0);
  });
});

describe('checkAudio', () => {
  const dir = mkdtempSync(join(tmpdir(), 'dinoverse-audio-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  const write = (file: string, bytes: number) => {
    const path = join(dir, file);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, Buffer.alloc(bytes));
  };
  const credit = (files: string[], extra: Partial<Credit> = {}): Credit => ({
    id: `credit-${files[0]}`,
    title: 'A sound',
    author: 'Someone',
    licence: 'CC0 1.0',
    modifications: 'None.',
    selfMade: false,
    files,
    sourceUrl: 'https://example.org/sound',
    ...extra,
  });
  const content = (credits: Credit[], creatures: Partial<Creature>[] = []) =>
    ({
      creatures: creatures.map((creature) => ({ file: 'x.json', creature })),
      credits,
      questions: [],
      periods: [],
      regions: [],
      statements: [],
    }) as unknown as LoadedContent;

  write('audio/creatures/ok.mp3', 1000);
  write('audio/creatures/big.mp3', MAX_AUDIO_BYTES);
  write('audio/names/long.mp3', MAX_NAME_AUDIO_BYTES);
  write('audio/ambient/by.mp3', 1000);
  write('audio/ambient/none.mp3', 1000);
  write('audio/.gitkeep', 0);

  const report = checkAudio(
    dir,
    content([
      credit(['audio/creatures/ok.mp3', 'audio/creatures/big.mp3']),
      credit(['audio/names/long.mp3'], { licence: 'Mine', selfMade: true, sourceUrl: undefined }),
      credit(['audio/ambient/by.mp3'], { licence: 'CC BY 4.0' }),
    ]),
  );
  const problemsFor = (file: string) =>
    report.problems.filter((problem) => problem.file === file).map((problem) => problem.problem);

  it('ignores placeholder files', () => {
    expect(report.checked).not.toContain('audio/.gitkeep');
  });

  it('passes a small, CC0 file', () => {
    expect(problemsFor('audio/creatures/ok.mp3')).toEqual([]);
  });

  it('fails a file of 200 KB or more', () => {
    expect(problemsFor('audio/creatures/big.mp3')).toEqual([
      expect.stringContaining('must be under 200 KB'),
    ]);
  });

  it('keeps the stricter 100 KB rule for name recordings', () => {
    expect(audioLimitFor('audio/names/x.mp3')).toBe(MAX_NAME_AUDIO_BYTES);
    expect(audioLimitFor('audio/ambient/x.mp3')).toBe(MAX_AUDIO_BYTES);
    expect(problemsFor('audio/names/long.mp3')).toEqual([
      expect.stringContaining('must be under 100 KB'),
    ]);
  });

  it('fails a file with no Credit, or a Credit that is not CC0 or self-made', () => {
    expect(problemsFor('audio/ambient/none.mp3')).toEqual(['has no Credit in credits.json']);
    expect(problemsFor('audio/ambient/by.mp3')).toEqual([
      expect.stringContaining('must be CC0 or self-made'),
    ]);
  });

  it('knows a CC0 licence when it sees one', () => {
    expect(isCc0('CC0 1.0')).toBe(true);
    expect(isCc0('cc0')).toBe(true);
    expect(isCc0('CC BY 4.0')).toBe(false);
  });

  it('checks that Creature sounds exist and match their Credit', () => {
    const sound = (file: string, creditId: string) => ({
      file,
      description: 'A rumble.',
      credit: creditId,
    });
    const { problems } = checkAudio(
      dir,
      content(
        [credit(['audio/creatures/ok.mp3'], { id: 'ok' })],
        [
          {
            id: 'rex',
            sounds: {
              call: sound('audio/creatures/missing.mp3', 'ok'),
              footsteps: sound('audio/creatures/ok.mp3', 'nope'),
            },
          },
        ],
      ),
    );
    const messages = problems.map((problem) => `${problem.file} ${problem.problem}`);
    expect(messages).toContainEqual(
      expect.stringMatching(/missing\.mp3 is listed by .* does not exist/),
    );
    expect(messages).toContainEqual(
      expect.stringMatching(/missing\.mp3 .* does not list the file/),
    );
    expect(messages).toContainEqual(expect.stringMatching(/ok\.mp3 .* unknown Credit "nope"/));
  });

  it('fails the script when a rule is broken', () => {
    const run = spawnSync(
      process.execPath,
      ['--import', 'tsx', 'scripts/check-audio.ts', '--public', dir],
      { encoding: 'utf8' },
    );
    expect(run.status).toBe(1);
    expect(run.stderr).toMatch(/audio problem/);
  });
});
