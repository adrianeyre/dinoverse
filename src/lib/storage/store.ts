/**
 * The single Zustand store for all saved child state, persisted under one localStorage key
 * with a version number and migrations (ADR 0001, PRD §12.1 State, R5).
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
// badges.json directly, not '../../data', so tests that mock the Creature list still load.
import badgesJson from '../../data/badges.json';
import type { Badge } from '../../data/schema';
import {
  applyQuizResult,
  awardBadges,
  today,
  type QuizOutcome,
  type QuizResult,
} from '../../features/quiz/rewards';
import { applyGameResult, type GameOutcome, type GameResult } from '../../features/games/rewards';
import { recordVisit, type VisitStatus } from '../../features/collection/streak';
import type { Rank } from '../../features/collection/ranks';
import { createSafeStorage } from './safe-storage';
import {
  SAVED_STATE_LIMITS,
  SAVED_STATE_VERSION,
  STORAGE_KEY,
  defaultSavedState,
  migrate,
  sanitize,
  type Creation,
  type Painting,
  type ParkPlacement,
  type SavedState,
  type SavedVolcano,
  type Settings,
} from './state';

export interface SavedStateStore extends SavedState {
  updateSettings: (changes: Partial<Settings>) => void;
  markCreatureMet: (id: string) => void;
  toggleFavourite: (id: string) => void;
  /** Saves a finished quiz's score and awards any Sticker and Badges it earned (Q7, Q8). */
  recordQuiz: (result: QuizResult) => QuizOutcome;
  /** Counts a finished game and awards any Badges it earned (§8.6, R1b). */
  recordGame: (result: GameResult) => GameOutcome;
  /**
   * Counts today's visit for the daily streak and awards any streak Badges (R4). Safe to call
   * more than once a day: only the first call changes anything.
   */
  recordVisit: (date?: string) => { status: VisitStatus; badges: Badge[]; rankUp?: Rank };
  /** Replaces My Dino Park's placements (G9). Sanitised, so at most 8 are kept. */
  setPark: (placements: ParkPlacement[]) => void;
  /** Adds a creation, or replaces the one with the same id (C1, C3). */
  saveCreation: (creation: Creation) => void;
  deleteCreation: (id: string) => void;
  /** Adds a painting, or replaces the one with the same id (C2). */
  savePainting: (painting: Painting) => void;
  deletePainting: (id: string) => void;
  /**
   * Adds a Volcano, or replaces the one with the same id (V-M6), and awards any Badges that
   * earns (V-M11). Returns false, and saves nothing, when the Journal already holds the most
   * Volcanoes allowed.
   */
  saveVolcano: (volcano: SavedVolcano) => {
    saved: boolean;
    badges: Badge[];
    rankUp?: Rank;
  };
  /** Deletes a Volcano. Badges already earned are kept. */
  deleteVolcano: (id: string) => void;
  /** Clears progress (R6). Settings are kept when `keepSettings` is true. */
  resetProgress: (options?: { keepSettings?: boolean }) => void;
  /** Replaces everything with an already-validated saved state, for example an import (R5). */
  replaceState: (state: SavedState) => void;
  resetAll: () => void;
}

/** Puts `item` in place of the entry with the same id, or at the end. */
const upsert = <T extends { id: string }>(list: T[], item: T): T[] =>
  list.some((entry) => entry.id === item.id)
    ? list.map((entry) => (entry.id === item.id ? item : entry))
    : [...list, item];

export const useSavedState = create<SavedStateStore>()(
  persist(
    (set, get) => ({
      ...defaultSavedState(),
      updateSettings: (changes) =>
        set((state) => ({
          settings: sanitize({ ...state, settings: { ...state.settings, ...changes } }).settings,
        })),
      markCreatureMet: (id) =>
        set((state) =>
          state.progress.creaturesMet.includes(id)
            ? state
            : {
                progress: { ...state.progress, creaturesMet: [...state.progress.creaturesMet, id] },
              },
        ),
      toggleFavourite: (id) =>
        set((state) => {
          const { favourites } = state.progress;
          return {
            progress: {
              ...state.progress,
              favourites: favourites.includes(id)
                ? favourites.filter((favourite) => favourite !== id)
                : [...favourites, id],
            },
          };
        }),
      recordQuiz: (result) => {
        const { progress, outcome } = applyQuizResult(
          get().progress,
          result,
          badgesJson as Badge[],
          today(),
        );
        set({ progress });
        return outcome;
      },
      recordGame: (result) => {
        const { progress, outcome } = applyGameResult(
          get().progress,
          result,
          badgesJson as Badge[],
          today(),
        );
        set({ progress });
        return outcome;
      },
      recordVisit: (date = today()) => {
        const current = get().progress;
        const visit = recordVisit(current.streak, date);
        if (visit.streak === current.streak) return { status: visit.status, badges: [] };
        const awarded = awardBadges(
          { ...current, streak: visit.streak },
          badgesJson as Badge[],
          date,
        );
        set({ progress: awarded.progress });
        return { status: visit.status, badges: awarded.badges, rankUp: awarded.rankUp };
      },
      setPark: (placements) =>
        set((state) => ({
          progress: sanitize({ ...state, progress: { ...state.progress, park: placements } })
            .progress,
        })),
      saveCreation: (creation) =>
        set((state) => ({
          progress: sanitize({
            ...state,
            progress: { ...state.progress, creations: upsert(state.progress.creations, creation) },
          }).progress,
        })),
      deleteCreation: (id) =>
        set((state) => ({
          progress: {
            ...state.progress,
            creations: state.progress.creations.filter((creation) => creation.id !== id),
          },
        })),
      savePainting: (painting) =>
        set((state) => ({
          progress: sanitize({
            ...state,
            progress: { ...state.progress, paintings: upsert(state.progress.paintings, painting) },
          }).progress,
        })),
      deletePainting: (id) =>
        set((state) => ({
          progress: {
            ...state.progress,
            paintings: state.progress.paintings.filter((painting) => painting.id !== id),
          },
        })),
      saveVolcano: (volcano) => {
        const current = get().progress;
        const exists = current.volcanoes.some((entry) => entry.id === volcano.id);
        if (!exists && current.volcanoes.length >= SAVED_STATE_LIMITS.volcanoes) {
          return { saved: false, badges: [] };
        }
        const progress = sanitize({
          settings: get().settings,
          progress: { ...current, volcanoes: upsert(current.volcanoes, volcano) },
        }).progress;
        const awarded = awardBadges(progress, badgesJson as Badge[], today());
        set({ progress: awarded.progress });
        return { saved: true, badges: awarded.badges, rankUp: awarded.rankUp };
      },
      deleteVolcano: (id) =>
        set((state) => ({
          progress: {
            ...state.progress,
            volcanoes: state.progress.volcanoes.filter((volcano) => volcano.id !== id),
          },
        })),
      resetProgress: ({ keepSettings = false } = {}) =>
        set((state) => {
          const fresh = defaultSavedState();
          return keepSettings ? { progress: fresh.progress, settings: state.settings } : fresh;
        }),
      replaceState: (next) => set(sanitize(next)),
      resetAll: () => set(defaultSavedState()),
    }),
    {
      name: STORAGE_KEY,
      version: SAVED_STATE_VERSION,
      storage: createSafeStorage<SavedState>(),
      partialize: ({ settings, progress }) => ({ settings, progress }),
      migrate: (persisted, version) => {
        try {
          return sanitize(migrate(persisted, version));
        } catch {
          return defaultSavedState();
        }
      },
      merge: (persisted, current) => ({ ...current, ...sanitize(persisted) }),
    },
  ),
);

export const useSettings = () => useSavedState((state) => state.settings);
