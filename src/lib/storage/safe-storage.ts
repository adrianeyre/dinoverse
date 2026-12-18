/**
 * The only module that touches localStorage (ADR 0001; enforced by the no-restricted-globals
 * lint rule). Every access is wrapped so private browsing, full storage or a corrupt value can
 * never crash the app: reads fall back to "nothing saved" and writes are dropped.
 */
import type { PersistStorage, StorageValue } from 'zustand/middleware';

function getLocalStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

export function createSafeStorage<S>(): PersistStorage<S> {
  return {
    getItem: (name) => {
      try {
        const raw = getLocalStorage()?.getItem(name);
        if (!raw) return null;
        const parsed: unknown = JSON.parse(raw);
        if (
          typeof parsed !== 'object' ||
          parsed === null ||
          !('state' in parsed) ||
          typeof (parsed as { version?: unknown }).version !== 'number'
        ) {
          return null;
        }
        return parsed as StorageValue<S>;
      } catch {
        return null;
      }
    },
    setItem: (name, value) => {
      try {
        getLocalStorage()?.setItem(name, JSON.stringify(value));
      } catch {
        // Storage is full or blocked: keep running with in-memory state.
      }
    },
    removeItem: (name) => {
      try {
        getLocalStorage()?.removeItem(name);
      } catch {
        // Ignore.
      }
    },
  };
}
