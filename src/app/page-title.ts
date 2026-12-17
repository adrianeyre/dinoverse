/**
 * Every page's own document title (WCAG 2.4.2 Page Titled). Each route in routes.tsx carries a
 * `handle` made by `title()`; Layout reads the deepest match, sets `document.title` and announces
 * the new page to screen readers.
 */
import type { Params, UIMatch } from 'react-router';
import { getCreature } from '../data';
import { useSavedState } from '../lib/storage/store';
import { pageTitle } from '../site';

type TitleSource = string | ((params: Params) => string);

export interface TitleHandle {
  title: TitleSource | undefined;
}

/** A route's `handle`. Leave out the page name for the home page. */
export function title(source?: TitleSource): TitleHandle {
  return { title: source };
}

/** "Tyrannosaurus rex", or "Mini quiz: Tyrannosaurus rex", from the route's `:id`. */
export function creature(page: string): (params: Params) => string {
  return ({ id }) => {
    const found = getCreature(id);
    if (!found) return 'Creature not found';
    return page ? `${page}: ${found.name}` : found.name;
  };
}

/** "Volcano Maker: Mount Rumble" for a saved Volcano, from the route's `:id`. */
export function volcano(): (params: Params) => string {
  return ({ id }) => {
    const found = useSavedState.getState().progress.volcanoes.find((entry) => entry.id === id);
    return found ? `Volcano Maker: ${found.name}` : 'Volcano Maker';
  };
}

/** The full document title for the deepest route that has one. */
export function titleFor(matches: UIMatch[]): string {
  for (let i = matches.length - 1; i >= 0; i--) {
    const match = matches[i]!;
    const handle = match.handle as TitleHandle | undefined;
    if (handle && 'title' in handle) {
      const source = handle.title;
      return pageTitle(typeof source === 'function' ? source(match.params) : source);
    }
  }
  return pageTitle();
}
