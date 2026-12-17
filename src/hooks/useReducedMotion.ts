import { useSyncExternalStore } from 'react';
import { useSavedState } from '../lib/storage/store';

const MOTION_QUERY = '(prefers-reduced-motion: reduce)';
const CONTRAST_QUERY = '(prefers-contrast: more)';

const matches = (query: string) =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query).matches
    : false;

/** True while the device asks for `query`, updating when the device setting changes. */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (callback) => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return () => {};
      }
      const media = window.matchMedia(query);
      media.addEventListener?.('change', callback);
      return () => media.removeEventListener?.('change', callback);
    },
    () => matches(query),
    () => false,
  );
}

/** The device's own reduced-motion and high-contrast preferences (P2). */
export const useSystemReducedMotion = () => useMediaQuery(MOTION_QUERY);
export const useSystemHighContrast = () => useMediaQuery(CONTRAST_QUERY);

/**
 * True when reduced motion is on: the grown-up's setting if they have chosen one, otherwise the
 * device's `prefers-reduced-motion` (P2, §11.3).
 */
export function useReducedMotion(): boolean {
  const system = useSystemReducedMotion();
  const setting = useSavedState((state) => state.settings.reducedMotion);
  return setting ?? system;
}

/** True when high contrast is on: the setting if chosen, otherwise `prefers-contrast: more`. */
export function useHighContrast(): boolean {
  const system = useSystemHighContrast();
  const setting = useSavedState((state) => state.settings.highContrast);
  return setting ?? system;
}
