import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SAVED_STATE_VERSION,
  STORAGE_KEY,
  defaultSavedState,
  migrate,
  migrations,
  sanitize,
  type SavedStateV1,
} from './state';
import { useSavedState } from './store';

const reset = () => {
  useSavedState.getState().resetAll();
  localStorage.clear();
};

describe('saved-state store', () => {
  beforeEach(reset);

  it('defaults to Level Expert, sound on and no name', () => {
    const { settings } = useSavedState.getState();
    expect(settings.level).toBe('expert');
    expect(settings.sound).toBe(true);
    expect(settings.name).toBe('');
  });

  it('persists everything under one localStorage key with a version number', () => {
    useSavedState.getState().updateSettings({ level: 'easy' });
    useSavedState.getState().markCreatureMet('tyrannosaurus-rex');
    expect(Object.keys(localStorage)).toEqual([STORAGE_KEY]);
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.version).toBe(SAVED_STATE_VERSION);
    expect(saved.state.settings.level).toBe('easy');
    expect(saved.state.progress.creaturesMet).toEqual(['tyrannosaurus-rex']);
  });

  it('keeps Favourites in saved state and toggles them', () => {
    useSavedState.getState().toggleFavourite('tyrannosaurus-rex');
    expect(useSavedState.getState().progress.favourites).toEqual(['tyrannosaurus-rex']);
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    expect(saved.state.progress.favourites).toEqual(['tyrannosaurus-rex']);
    useSavedState.getState().toggleFavourite('tyrannosaurus-rex');
    expect(useSavedState.getState().progress.favourites).toEqual([]);
  });

  it('migrates a version 2 save to the latest version with no Favourites', async () => {
    const v2 = {
      settings: { level: 'easy' },
      progress: { creaturesMet: ['tyrannosaurus-rex'] },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: v2, version: 2 }));
    await useSavedState.persist.rehydrate();
    const { settings, progress } = useSavedState.getState();
    expect(settings.level).toBe('easy');
    expect(progress).toMatchObject({ creaturesMet: ['tyrannosaurus-rex'], favourites: [] });
  });

  it('migrates a version 3 save to the latest version with default An Adult height and no rewards yet', async () => {
    const v3 = {
      settings: { level: 'easy', name: 'Sam' },
      progress: { creaturesMet: ['tyrannosaurus-rex'], favourites: ['tyrannosaurus-rex'] },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: v3, version: 3 }));
    await useSavedState.persist.rehydrate();
    const { settings, progress } = useSavedState.getState();
    expect(settings).toMatchObject({
      level: 'easy',
      name: 'Sam',
      childHeightCm: 120,
      adaptive: false,
    });
    expect(progress).toEqual({
      creaturesMet: ['tyrannosaurus-rex'],
      favourites: ['tyrannosaurus-rex'],
      quizzesCompleted: 0,
      quizBests: {},
      stickers: [],
      badges: [],
      gamesWon: 0,
      gameWins: {},
      streak: { current: 0, best: 0, daysVisited: 0, lastVisit: null },
      park: [],
      creations: [],
      paintings: [],
      volcanoes: [],
    });
  });

  it('migrates a version 5 save to version 6 with an empty streak, park and Journal', async () => {
    const v5 = {
      settings: { level: 'easy', name: 'Sam' },
      progress: {
        creaturesMet: ['tyrannosaurus-rex'],
        favourites: [],
        quizzesCompleted: 1,
        quizBests: {},
        stickers: [],
        badges: [],
        gamesWon: 3,
        gameWins: { 'fossil-dig': 3 },
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: v5, version: 5 }));
    await useSavedState.persist.rehydrate();
    const { progress } = useSavedState.getState();
    expect(progress).toMatchObject({
      gamesWon: 3,
      streak: { current: 0, best: 0, daysVisited: 0, lastVisit: null },
      park: [],
      creations: [],
      paintings: [],
    });
  });

  it('migrates a version 6 save to version 7: sound settings, and contrast and motion follow the device unless switched on', async () => {
    const v6 = {
      settings: { level: 'easy', sound: false, highContrast: true, reducedMotion: false },
      progress: { creaturesMet: ['tyrannosaurus-rex'] },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: v6, version: 6 }));
    await useSavedState.persist.rehydrate();
    const { settings, progress } = useSavedState.getState();
    expect(settings).toMatchObject({
      level: 'easy',
      sound: false,
      muted: false,
      volume: 0.8,
      ambient: false,
      dyslexiaFont: false,
      arIntroSeen: false,
      highContrast: true,
      reducedMotion: null,
    });
    expect(progress.creaturesMet).toEqual(['tyrannosaurus-rex']);
  });

  it('keeps volume between 0 and 1', () => {
    useSavedState.getState().updateSettings({ volume: 0.3 });
    expect(useSavedState.getState().settings.volume).toBe(0.3);
    useSavedState.getState().updateSettings({ volume: 7 });
    expect(useSavedState.getState().settings.volume).toBe(0.8);
  });

  it('saves, replaces and deletes creations and paintings', () => {
    const creation = {
      id: 'c1',
      name: 'Spiky',
      head: 'horned',
      body: 'bulky',
      tail: 'club',
      colour: '#33aa55',
      pattern: 'spots',
      patternColour: '#ffffff',
      created: '2026-12-14',
      updated: '2026-12-14',
    };
    const store = useSavedState.getState();
    store.saveCreation(creation);
    store.saveCreation({ ...creation, name: 'Spikier' });
    expect(useSavedState.getState().progress.creations).toEqual([{ ...creation, name: 'Spikier' }]);
    store.deleteCreation('c1');
    expect(useSavedState.getState().progress.creations).toEqual([]);
    store.savePainting({
      id: 'p1',
      creatureId: 'tyrannosaurus-rex',
      colours: { head: '#ff0000', bad: 'red' },
      created: '2026-12-14',
    });
    expect(useSavedState.getState().progress.paintings[0]!.colours).toEqual({ head: '#ff0000' });
    store.deletePainting('p1');
    expect(useSavedState.getState().progress.paintings).toEqual([]);
  });

  it('keeps at most 8 park placements, each inside the scene', () => {
    const placements = Array.from({ length: 10 }, (_, i) => ({
      key: `k${i}`,
      creatureId: 'triceratops',
      x: i === 0 ? 2 : 0.5,
      y: 0.5,
    }));
    useSavedState.getState().setPark(placements);
    const { park } = useSavedState.getState().progress;
    expect(park).toHaveLength(8);
    expect(park.map((placement) => placement.key)).not.toContain('k0');
  });

  it('resets progress and can keep settings (R6)', () => {
    const store = useSavedState.getState();
    store.updateSettings({ level: 'easy', name: 'Sam' });
    store.markCreatureMet('tyrannosaurus-rex');
    store.resetProgress({ keepSettings: true });
    expect(useSavedState.getState().settings).toMatchObject({ level: 'easy', name: 'Sam' });
    expect(useSavedState.getState().progress.creaturesMet).toEqual([]);
    store.resetProgress();
    expect(useSavedState.getState().settings.name).toBe('');
  });

  it('drops damaged streaks, creations and paintings', () => {
    const clean = sanitize({
      progress: {
        streak: { current: 2, best: 1, daysVisited: 1, lastVisit: '2026-12-14' },
        creations: [{ id: 'x', name: 'No parts' }],
        paintings: 'lots',
        park: [{ key: 'a', creatureId: 'triceratops', x: 0.2, y: 0.3 }],
      },
    });
    expect(clean.progress.streak).toEqual({
      current: 2,
      best: 2,
      daysVisited: 2,
      lastVisit: '2026-12-14',
    });
    expect(clean.progress.creations).toEqual([]);
    expect(clean.progress.paintings).toEqual([]);
    expect(clean.progress.park).toEqual([{ key: 'a', creatureId: 'triceratops', x: 0.2, y: 0.3 }]);
  });

  it('migrates a version 4 save to version 5 with no game wins yet', async () => {
    const v4 = {
      settings: { level: 'easy', name: 'Sam', dadHeightCm: 170, adaptive: true },
      progress: {
        creaturesMet: ['tyrannosaurus-rex'],
        favourites: [],
        quizzesCompleted: 2,
        quizBests: {},
        stickers: [],
        badges: [{ id: 'first-quiz', earned: '2026-12-01' }],
      },
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: v4, version: 4 }));
    await useSavedState.persist.rehydrate();
    const { settings, progress } = useSavedState.getState();
    // The Dad height became An Adult (version 8), then A Child at the usual height (version 9).
    expect(settings).toMatchObject({ childHeightCm: 120, adaptive: true });
    expect(settings).not.toHaveProperty('adultHeightCm');
    expect(progress).toMatchObject({
      quizzesCompleted: 2,
      badges: [{ id: 'first-quiz', earned: '2026-12-01' }],
      gamesWon: 0,
      gameWins: {},
    });
  });

  it('counts finished games and awards game Badges that survive a reload (§8.6)', async () => {
    const first = useSavedState.getState().recordGame({ gameId: 'fossil-dig' });
    expect(first.wins).toBe(1);
    expect(first.badges.map((badge) => badge.id)).toEqual(['first-game']);
    for (let i = 0; i < 4; i++) useSavedState.getState().recordGame({ gameId: 'memory-match' });
    const saved = localStorage.getItem(STORAGE_KEY)!;
    useSavedState.setState(defaultSavedState());
    localStorage.setItem(STORAGE_KEY, saved);
    await useSavedState.persist.rehydrate();
    const { progress } = useSavedState.getState();
    expect(progress.gamesWon).toBe(5);
    expect(progress.gameWins).toEqual({ 'fossil-dig': 1, 'memory-match': 4 });
    expect(progress.badges.map((badge) => badge.id)).toEqual(['first-game', 'game-explorer']);
  });

  it('records one visit a day and awards streak Badges from the best run (R4)', () => {
    const { recordVisit } = useSavedState.getState();
    expect(recordVisit('2026-12-01')).toEqual({ status: 'first', badges: [] });
    expect(recordVisit('2026-12-01')).toEqual({ status: 'same-day', badges: [] });
    recordVisit('2026-12-02');
    const third = recordVisit('2026-12-03');
    expect(third.status).toBe('continued');
    expect(third.badges.map((badge) => badge.id)).toEqual(['three-day-explorer']);
    // A missed day: a fresh start, nothing taken away.
    const back = recordVisit('2026-12-09');
    expect(back).toEqual({ status: 'restarted', badges: [] });
    const { progress } = useSavedState.getState();
    expect(progress.streak).toEqual({
      current: 1,
      best: 3,
      daysVisited: 4,
      lastVisit: '2026-12-09',
    });
    expect(progress.badges.map((badge) => badge.id)).toEqual(['three-day-explorer']);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).state.progress.streak.best).toBe(3);
  });

  it('saves quiz scores, Stickers and Badges so they survive a reload (Q7, Q8)', async () => {
    useSavedState.getState().markCreatureMet('tyrannosaurus-rex');
    const outcome = useSavedState.getState().recordQuiz({
      quizId: 'mini:tyrannosaurus-rex',
      score: 3,
      total: 3,
      creatureId: 'tyrannosaurus-rex',
    });
    expect(outcome.stars).toBe(3);
    expect(outcome.stickers).toEqual(['tyrannosaurus-rex']);
    expect(outcome.badges.map((badge) => badge.id)).toEqual(['first-quiz', 'first-sticker']);
    const saved = localStorage.getItem(STORAGE_KEY)!;

    // A reload: wipe memory, then read the save back.
    useSavedState.setState(defaultSavedState());
    localStorage.setItem(STORAGE_KEY, saved);
    await useSavedState.persist.rehydrate();
    const { progress } = useSavedState.getState();
    expect(progress.quizBests['mini:tyrannosaurus-rex']).toEqual({ score: 3, total: 3, stars: 3 });
    expect(progress.stickers.map((sticker) => sticker.id)).toEqual(['tyrannosaurus-rex']);
    expect(progress.badges.map((badge) => badge.id)).toEqual(['first-quiz', 'first-sticker']);
    expect(progress.stickers[0]!.earned).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('drops damaged scores, Stickers and an out-of-range A Child height', () => {
    const clean = sanitize({
      settings: { childHeightCm: 9000, adaptive: 'yes' },
      progress: {
        quizzesCompleted: -2,
        quizBests: {
          big: { score: 11, total: 10, stars: 3 },
          ok: { score: 1, total: 3, stars: 1 },
        },
        stickers: [
          { id: 'a', earned: 'yesterday' },
          { id: 'b', earned: '2026-12-14' },
          { id: 'b', earned: '2026-12-15' },
        ],
        badges: 'lots',
      },
    });
    expect(clean.settings).toMatchObject({ childHeightCm: 120, adaptive: false });
    expect(clean.progress).toMatchObject({
      quizzesCompleted: 0,
      quizBests: { ok: { score: 1, total: 3, stars: 1 } },
      stickers: [{ id: 'b', earned: '2026-12-14' }],
      badges: [],
    });
  });

  it('migrates a version 1 save to the latest version on load', async () => {
    const v1: SavedStateV1 = {
      name: 'Explorer',
      level: 'easy',
      soundOn: false,
      creaturesMet: ['tyrannosaurus-rex'],
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: v1, version: 1 }));
    await useSavedState.persist.rehydrate();
    const { settings, progress } = useSavedState.getState();
    expect(settings).toMatchObject({
      name: 'Explorer',
      level: 'easy',
      sound: false,
      autoRotate: true,
    });
    expect(progress.creaturesMet).toEqual(['tyrannosaurus-rex']);
  });

  it.each([
    ['invalid JSON', '{not json'],
    ['a bare number', '42'],
    [
      'state with the wrong types',
      JSON.stringify({ state: { settings: { level: 'wizard', sound: 'loud' } }, version: 2 }),
    ],
    ['an unknown old version', JSON.stringify({ state: {}, version: 0 })],
    ['a missing state', JSON.stringify({ version: 2 })],
  ])('falls back to defaults without crashing when the save is %s', async (_label, raw) => {
    localStorage.setItem(STORAGE_KEY, raw);
    await expect(useSavedState.persist.rehydrate()).resolves.not.toThrow();
    const { settings } = useSavedState.getState();
    expect(settings.level).toBe('expert');
    expect(settings.sound).toBe(true);
  });

  it('keeps working when localStorage throws', async () => {
    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    const setSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });
    await useSavedState.persist.rehydrate();
    expect(() => useSavedState.getState().updateSettings({ level: 'easy' })).not.toThrow();
    expect(useSavedState.getState().settings.level).toBe('easy');
    spy.mockRestore();
    setSpy.mockRestore();
  });
});

describe('migrate', () => {
  it('upgrades v1 to the latest version', () => {
    expect(migrate({ name: 'Rex', soundOn: false }, 1)).toEqual(
      migrations[9]!(
        migrations[8]!(
          migrations[7]!(
            migrations[6]!(
              migrations[5]!(
                migrations[4]!(
                  migrations[3]!(migrations[2]!(migrations[1]!({ name: 'Rex', soundOn: false }))),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    expect(migrate({ name: 'Rex', soundOn: false }, 1)).toMatchObject({
      settings: { name: 'Rex', sound: false, level: 'expert' },
      progress: { creaturesMet: [], favourites: [] },
    });
  });

  it('renames the Dad height, picks British male and adds the 3D switches in version 8', () => {
    const v7 = {
      settings: { name: 'Sam', dadHeightCm: 165, voiceURI: 'daniel', autoRotate: false },
      progress: { creaturesMet: [] },
    };
    const v8 = migrations[7]!(v7) as { settings: Record<string, unknown> };
    expect(v8.settings).toEqual({
      name: 'Sam',
      autoRotate: false,
      adultHeightCm: 165,
      voice: 'gb-male',
      showLabels: true,
      habitat: false,
    });
    expect(sanitize(migrate(v8, 8)).settings).toMatchObject({ voice: 'gb-male' });
  });

  it('swaps An Adult for A Child at the usual height in version 9', () => {
    const v8 = {
      settings: { name: 'Sam', adultHeightCm: 165, habitat: true },
      progress: { creaturesMet: [] },
    };
    const v9 = migrate(v8, 8) as { settings: Record<string, unknown> };
    expect(v9.settings).toEqual({ name: 'Sam', childHeightCm: 120, habitat: true });
    expect(sanitize(v9).settings).toMatchObject({ childHeightCm: 120, habitat: true });
  });

  it('throws for a version with no migration path', () => {
    expect(() => migrate({}, 0)).toThrow(/No migration/);
  });
});

describe('Volcanoes in saved state (V-M6, V-M11)', () => {
  beforeEach(reset);

  const params = {
    type: 'stratovolcano',
    height: 85,
    slope: 70,
    craterSize: 20,
    vents: 1,
    rock: 'ash',
    snowCap: true,
    lavaColour: 'orange',
    runny: 35,
    amount: 45,
    eruption: 'explosive',
    setting: 'island',
    night: false,
    scaleDinosaur: false,
    seed: 2147483000,
    generatorVersion: 1,
  } as const;
  const volcano = (id: string, name = 'Mount Rumble') => ({
    id,
    name,
    params: { ...params },
    created: '2026-12-14',
    updated: '2026-12-14',
  });

  it('migrates a version 9 save to version 10 with no Volcanoes', async () => {
    const v9 = {
      settings: { level: 'easy' },
      progress: { creaturesMet: ['triceratops'], creations: [], paintings: [] },
    };
    expect(migrations[9]!(v9)).toEqual({ ...v9, progress: { ...v9.progress, volcanoes: [] } });
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ state: v9, version: 9 }));
    await useSavedState.persist.rehydrate();
    const { progress } = useSavedState.getState();
    expect(progress.creaturesMet).toEqual(['triceratops']);
    expect(progress.volcanoes).toEqual([]);
    expect(SAVED_STATE_VERSION).toBe(10);
  });

  it('stores only the name, parameters, seed and generator version, under 1 KB each', () => {
    useSavedState.getState().saveVolcano(volcano('v1', 'A very long Volcano name of forty chars'));
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)!).state.progress.volcanoes[0];
    expect(Object.keys(saved).sort()).toEqual(['created', 'id', 'name', 'params', 'updated']);
    expect(saved.params.seed).toBe(2147483000);
    expect(saved.params.generatorVersion).toBe(1);
    expect(new TextEncoder().encode(JSON.stringify(saved)).length).toBeLessThan(1024);
  });

  it('saves over and renames a Volcano with the same id, and deletes it', () => {
    const store = useSavedState.getState();
    store.saveVolcano(volcano('v1'));
    store.saveVolcano({ ...volcano('v1', 'Big Bertha'), params: { ...params, height: 20 } });
    const { volcanoes } = useSavedState.getState().progress;
    expect(volcanoes).toHaveLength(1);
    expect(volcanoes[0]).toMatchObject({ name: 'Big Bertha', params: { height: 20 } });
    store.deleteVolcano('v1');
    expect(useSavedState.getState().progress.volcanoes).toEqual([]);
  });

  it('keeps at most 20 Volcanoes and refuses a 21st', () => {
    const store = useSavedState.getState();
    for (let i = 0; i < 20; i++) expect(store.saveVolcano(volcano(`v${i}`)).saved).toBe(true);
    expect(store.saveVolcano(volcano('v20')).saved).toBe(false);
    expect(useSavedState.getState().progress.volcanoes).toHaveLength(20);
    // Saving over one that is already there still works at the limit.
    expect(store.saveVolcano(volcano('v3', 'Renamed')).saved).toBe(true);
  });

  it('clamps damaged Volcano parameters and drops broken entries', () => {
    const clean = sanitize({
      progress: {
        volcanoes: [
          { ...volcano('ok'), params: { ...params, height: 400, vents: 0, rock: 'cheese' } },
          { ...volcano('bad'), params: { ...params, type: 'unicorn' } },
          { id: 'no-name', params },
        ],
      },
    });
    expect(clean.progress.volcanoes.map((v) => v.id)).toEqual(['ok']);
    expect(clean.progress.volcanoes[0]!.params).toMatchObject({ height: 100, vents: 1 });
    expect(clean.progress.volcanoes[0]!.params.rock).toBe('basalt');
  });

  it('awards the Volcanologist Badge once, for the first Volcano, and keeps it after deleting', () => {
    const store = useSavedState.getState();
    const first = store.saveVolcano(volcano('v1'));
    expect(first.badges.map((badge) => badge.id)).toEqual(['volcanologist']);
    expect(store.saveVolcano(volcano('v2')).badges).toEqual([]);
    store.deleteVolcano('v1');
    store.deleteVolcano('v2');
    expect(useSavedState.getState().progress.badges.map((badge) => badge.id)).toEqual([
      'volcanologist',
    ]);
    expect(store.saveVolcano(volcano('v3')).badges).toEqual([]);
  });

  it('counts the Badge towards Ranks', () => {
    const store = useSavedState.getState();
    useSavedState.setState((state) => ({
      progress: { ...state.progress, badges: [{ id: 'first-quiz', earned: '2026-12-01' }] },
    }));
    const outcome = store.saveVolcano(volcano('v1'));
    expect(outcome.rankUp?.id).toBe('fossil-hunter');
  });

  it('clears Volcanoes on a Parent reset', () => {
    const store = useSavedState.getState();
    store.saveVolcano(volcano('v1'));
    store.resetProgress({ keepSettings: true });
    expect(useSavedState.getState().progress.volcanoes).toEqual([]);
  });
});
