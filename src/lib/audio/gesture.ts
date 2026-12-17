/**
 * When sound may start: browsers block sound before the page has had a tap or key press, and
 * sound should never surprise a child. Shared by the world map's ambience and Volcano Maker.
 */
import { useSyncExternalStore } from 'react';

const GESTURES = ['pointerdown', 'keydown', 'touchstart'] as const;

/**
 * Runs `start` once the page has had a tap, click or key press (browsers block sound before
 * that, and sound should never surprise a child). Returns a function that cancels the wait.
 */
export function afterUserGesture(start: () => void): () => void {
  const activation = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } })
    .userActivation;
  if (!activation || activation.hasBeenActive) {
    start();
    return () => {};
  }
  const cancel = () => GESTURES.forEach((name) => window.removeEventListener(name, run, true));
  function run() {
    cancel();
    start();
  }
  GESTURES.forEach((name) => window.addEventListener(name, run, true));
  return cancel;
}

const subscribeVisibility = (listener: () => void) => {
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
};
const pageVisible = () => document.visibilityState !== 'hidden';

/** True while the page is on screen (not a hidden tab), so sound can pause when it is not. */
export const usePageVisible = () =>
  useSyncExternalStore(subscribeVisibility, pageVisible, () => false);
