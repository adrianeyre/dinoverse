/**
 * Progress export and import (PRD R5, ADR 0001). A backup file is the same versioned saved-state
 * object kept in localStorage, wrapped with a marker so other JSON files are easy to reject.
 * Older versions are migrated on import; anything unreadable is rejected without touching the
 * current progress.
 */
import { SAVED_STATE_VERSION, migrate, sanitize, type SavedState } from './state';

export const BACKUP_APP = 'dinoverse';

export interface BackupFile {
  app: typeof BACKUP_APP;
  /** Saved-state version of `state`. */
  version: number;
  /** ISO date the file was made. */
  exported: string;
  state: SavedState;
}

export function makeBackup(state: SavedState, date = new Date()): BackupFile {
  return {
    app: BACKUP_APP,
    version: SAVED_STATE_VERSION,
    exported: date.toISOString().slice(0, 10),
    state: { settings: state.settings, progress: state.progress },
  };
}

export const backupText = (state: SavedState, date = new Date()) =>
  `${JSON.stringify(makeBackup(state, date), null, 2)}\n`;

export const backupFileName = (date = new Date()) =>
  `dinoverse-progress-${date.toISOString().slice(0, 10)}.json`;

export type ImportResult = { ok: true; state: SavedState } | { ok: false; message: string };

const NOT_A_BACKUP =
  'That file isn’t a Dinoverse progress file. Choose the file you saved with “Export progress”.';

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Reads a backup. Accepts our export format and the raw localStorage object (`{ state, version }`),
 * from any saved-state version up to the current one.
 */
export function readBackup(text: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, message: NOT_A_BACKUP };
  }
  if (!isRecord(data) || !isRecord(data.state)) return { ok: false, message: NOT_A_BACKUP };
  if ('app' in data && data.app !== BACKUP_APP) return { ok: false, message: NOT_A_BACKUP };
  const { version } = data;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return { ok: false, message: NOT_A_BACKUP };
  }
  if (version > SAVED_STATE_VERSION) {
    return {
      ok: false,
      message:
        'That file was made by a newer Dinoverse. Reload the page to get the newest version, then try again.',
    };
  }
  const state = data.state;
  if (version > 1 && !isRecord(state.settings) && !isRecord(state.progress)) {
    return { ok: false, message: NOT_A_BACKUP };
  }
  try {
    return { ok: true, state: sanitize(migrate(state, version)) };
  } catch {
    return { ok: false, message: NOT_A_BACKUP };
  }
}
