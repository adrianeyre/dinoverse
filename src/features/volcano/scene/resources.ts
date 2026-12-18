/**
 * GPU resource lifetimes for Volcano Maker (PRD §12.4). Geometry, materials and textures that the
 * scene makes itself are freed when they are replaced (a rebuilt mountain, a new eruption style)
 * and when the page is left.
 */
import { useEffect, useMemo, type DependencyList } from 'react';

export interface Disposable {
  dispose: () => void;
}

const isDisposable = (value: unknown): value is Disposable =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Disposable).dispose === 'function';

/** Frees every disposable value in `value`: itself, or the items of an array or object. */
export function disposeValue(value: unknown) {
  if (isDisposable(value)) {
    value.dispose();
    return;
  }
  if (Array.isArray(value)) {
    value.forEach(disposeValue);
    return;
  }
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach((item) => {
      if (isDisposable(item)) item.dispose();
    });
  }
}

/**
 * Makes GPU resources with `make` (like useMemo) and frees them when the dependencies change or
 * the component unmounts. Freeing a three.js resource only releases its GPU copy, so a remount
 * that reuses it (React StrictMode) simply uploads it again.
 */
export function useDisposable<T>(make: () => T, deps: DependencyList): T {
  // A pass-through of the caller's own dependency list, like useMemo itself.
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/use-memo
  const value = useMemo(make, deps);
  useEffect(() => () => disposeValue(value), [value]);
  return value;
}
