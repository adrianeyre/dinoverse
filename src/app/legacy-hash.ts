/**
 * Dinoverse used a hash router until ADR 0009, so old bookmarks, shared links and QR codes look
 * like `/#/creatures/triceratops`. Before the router starts, this swaps such an address for its
 * path, `/creatures/triceratops`, without adding a history entry.
 */

/** The path an old `#/…` address stands for, or null for any other hash (like `#main`). */
export function pathFromLegacyHash(hash: string, base = '/'): string | null {
  if (!hash.startsWith('#/')) return null;
  return `${base.replace(/\/$/, '')}${hash.slice(1)}`;
}

/** Rewrites an old hash address in place. Returns true when it did. */
export function redirectLegacyHash(
  location: Pick<Location, 'hash'> = window.location,
  history: Pick<History, 'replaceState' | 'state'> = window.history,
  base: string = import.meta.env.BASE_URL,
): boolean {
  const path = pathFromLegacyHash(location.hash, base);
  if (path === null) return false;
  history.replaceState(history.state, '', path);
  return true;
}
