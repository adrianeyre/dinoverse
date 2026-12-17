import { matchRoutes, type UIMatch } from 'react-router';
import { describe, expect, it } from 'vitest';
import { creatures } from '../data';
import { titleFor } from './page-title';
import { routes } from './routes';
import { canonicalPath, findSeoPage, fitDescription, seoPages } from './seo-pages';
import { headFor } from './useHeadTags';

const pages = seoPages(creatures);

/** The title the app itself gives a path, from the route handles. */
function appTitle(path: string): string {
  const matches = matchRoutes(routes, path) ?? [];
  return titleFor(
    matches.map(({ route, params, pathname }) => ({
      id: route.id ?? '',
      pathname,
      params,
      data: undefined,
      loaderData: undefined,
      handle: route.handle,
    })) as UIMatch[],
  );
}

describe('prerendered pages (ADR 0009)', () => {
  it('gives every page the same title the app does', () => {
    for (const page of pages) expect(page.title, page.path).toBe(appTitle(page.path));
  });

  it('covers every static route, or skips it on purpose', () => {
    const skipped = new Set([
      'creatures/:id',
      'creatures/:id/quiz',
      'creatures/:id/size',
      'creatures/:id/same-time',
      'creatures/:id/paint',
      'skeleton/:id',
      'games/:gameId',
      // Saved creations, different for every child.
      'create/:id',
      'volcano/:id',
      '*',
    ]);
    const paths = routes[0]!.children!.map((route) => (route.index ? '' : route.path!));
    for (const path of paths) {
      if (skipped.has(path)) continue;
      expect(findSeoPage(pages, `/${path}`), path).toBeDefined();
    }
  });

  it('has a page for every Creature, with its size and same-time pages', () => {
    for (const creature of creatures) {
      for (const sub of ['', '/size', '/same-time']) {
        expect(findSeoPage(pages, `/creatures/${creature.id}${sub}`)).toBeDefined();
      }
      expect(Boolean(findSeoPage(pages, `/creatures/${creature.id}/paint`))).toBe(
        Boolean(creature.paint),
      );
    }
  });

  it('finds a page with or without its trailing slash', () => {
    expect(canonicalPath('/browse/')).toBe('/browse');
    expect(canonicalPath('/')).toBe('/');
    expect(findSeoPage(pages, '/browse/')?.path).toBe('/browse');
  });

  it('fits descriptions within 160 characters', () => {
    const long = 'x'.repeat(170);
    expect(fitDescription([long, 'Short and sweet.'])).toBe(
      'Short and sweet. Free for kids, with no ads, accounts or tracking.',
    );
  });

  it('gives the browser the same description and canonical address as the build', () => {
    const triceratops = findSeoPage(pages, '/creatures/triceratops')!;
    expect(headFor('/creatures/triceratops')).toEqual({
      description: triceratops.description,
      canonical: 'https://dinoverse.adrianeyre.co.uk/creatures/triceratops',
    });
    expect(headFor('/settings').canonical).toBeNull();
    expect(headFor('/volcano/abc').canonical).toBeNull();
  });
});
