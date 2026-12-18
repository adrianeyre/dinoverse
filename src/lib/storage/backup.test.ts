import { beforeEach, describe, expect, it } from 'vitest';
import { backupFileName, backupText, makeBackup, readBackup } from './backup';
import { SAVED_STATE_VERSION } from './state';
import { useSavedState } from './store';

const progressed = () => {
  useSavedState.getState().resetAll();
  const store = useSavedState.getState();
  store.updateSettings({ name: 'Sam', level: 'easy', childHeightCm: 130 });
  store.markCreatureMet('tyrannosaurus-rex');
  store.toggleFavourite('triceratops');
  store.recordQuiz({
    quizId: 'mini:tyrannosaurus-rex',
    score: 3,
    total: 3,
    creatureId: 'tyrannosaurus-rex',
  });
  store.recordGame({ gameId: 'fossil-dig' });
  store.recordVisit('2026-12-13');
  store.recordVisit('2026-12-14');
  store.setPark([{ key: 'a', creatureId: 'tyrannosaurus-rex', x: 0.8, y: 0.6 }]);
  store.saveCreation({
    id: 'c1',
    name: 'Spiky',
    head: 'horned',
    body: 'plated',
    tail: 'club',
    colour: '#2a9d8f',
    pattern: 'spots',
    patternColour: '#ffffff',
    created: '2026-12-14',
    updated: '2026-12-14',
  });
  store.savePainting({
    id: 'p1',
    creatureId: 'tyrannosaurus-rex',
    colours: { head: '#3a6fd1' },
    created: '2026-12-14',
  });
  store.saveVolcano({
    id: 'v1',
    name: 'Mount Rumble',
    params: {
      type: 'caldera',
      height: 45,
      slope: 50,
      craterSize: 95,
      vents: 2,
      rock: 'ash',
      snowCap: false,
      lavaColour: 'green',
      runny: 55,
      amount: 40,
      eruption: 'ooze',
      setting: 'jungle',
      night: true,
      scaleDinosaur: true,
      seed: 31337,
      generatorVersion: 1,
    },
    created: '2026-12-14',
    updated: '2026-12-14',
  });
};

const snapshot = () => {
  const { settings, progress } = useSavedState.getState();
  return structuredClone({ settings, progress });
};

describe('progress export, import and reset (R5, R6)', () => {
  beforeEach(progressed);

  it('export, reset, then import gives back identical progress', () => {
    const before = snapshot();
    const file = backupText(useSavedState.getState());
    useSavedState.getState().resetProgress();
    expect(useSavedState.getState().progress.creaturesMet).toEqual([]);
    const result = readBackup(file);
    expect(result.ok).toBe(true);
    if (result.ok) useSavedState.getState().replaceState(result.state);
    expect(snapshot()).toEqual(before);
    // Volcanoes travel with the backup too (R5, V-M6).
    expect(snapshot().progress.volcanoes.map((volcano) => volcano.params.seed)).toEqual([31337]);
  });

  it('exports the versioned saved state with a dated file name', () => {
    const backup = makeBackup(useSavedState.getState(), new Date('2026-12-14T09:00:00Z'));
    expect(backup).toMatchObject({
      app: 'dinoverse',
      version: SAVED_STATE_VERSION,
      exported: '2026-12-14',
    });
    expect(backup.state.progress.creations[0]!.name).toBe('Spiky');
    expect(backupFileName(new Date('2026-12-14T09:00:00Z'))).toBe(
      'dinoverse-progress-2026-12-14.json',
    );
  });

  it('migrates an older file, including a raw localStorage copy', () => {
    const v1 = JSON.stringify({
      version: 1,
      state: { name: 'Rex', level: 'easy', creaturesMet: ['triceratops'] },
    });
    const result = readBackup(v1);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.settings).toMatchObject({ name: 'Rex', level: 'easy' });
    expect(result.state.progress).toMatchObject({
      creaturesMet: ['triceratops'],
      creations: [],
      park: [],
    });

    const v5 = JSON.stringify({ version: 5, state: { settings: {}, progress: { gamesWon: 4 } } });
    const upgraded = readBackup(v5);
    expect(upgraded.ok && upgraded.state.progress.gamesWon).toBe(4);
  });

  it.each([
    ['not JSON', 'hello'],
    ['another app', JSON.stringify({ app: 'other', version: 6, state: {} })],
    ['no version', JSON.stringify({ state: { settings: {}, progress: {} } })],
    ['no state', JSON.stringify({ version: 6 })],
    ['an empty object as state', JSON.stringify({ version: 6, state: {} })],
    ['an array', '[1, 2, 3]'],
  ])('rejects %s with a friendly message', (_, text) => {
    const result = readBackup(text);
    expect(result).toEqual({
      ok: false,
      message: expect.stringMatching(/isn’t a Dinoverse progress file/),
    });
  });

  it('rejects a file from a newer version', () => {
    const result = readBackup(
      JSON.stringify({ version: SAVED_STATE_VERSION + 1, state: { settings: {}, progress: {} } }),
    );
    expect(result).toEqual({ ok: false, message: expect.stringMatching(/newer Dinoverse/) });
  });
});
