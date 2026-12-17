/**
 * Accessibility checks on rendered pages (#99, PRD P2, §11.3): axe finds no serious or critical
 * problems, each page has one h1 and no skipped heading levels, the landmarks make sense, and every
 * picture has alt text. Colour contrast needs a real browser, so it is checked by
 * src/styles/contrast.test.ts here and by tests/e2e/a11y.spec.ts in Chromium.
 */
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GAMES } from '../features/games/registry';
import { useParentGate } from '../features/settings/parent-gate';
import type { Level } from '../lib/storage/state';
import { useSavedState } from '../lib/storage/store';
import { routes } from './routes';

/** The pages the issue names, plus every other page a child can reach. */
const PAGES = [
  '/',
  '/browse',
  '/creatures/tyrannosaurus-rex',
  '/creatures/pteranodon',
  '/creatures/velociraptor/quiz',
  '/quiz',
  '/games',
  '/games/fossil-dig',
  '/games/build-a-dinosaur',
  '/games/guess-the-dino',
  '/games/diet-sorting',
  '/games/memory-match',
  '/games/fact-or-fib',
  '/games/top-trumps',
  '/games/footprint-tracker',
  '/settings',
  '/settings/questions',
  '/credits',
  '/about-science',
  '/timeline',
  '/fossil-map',
  '/collection',
  '/journal',
  '/park',
  '/create',
  '/volcano',
  '/lineup',
  '/creatures/tyrannosaurus-rex/size',
  '/creatures/tyrannosaurus-rex/same-time',
  '/creatures/tyrannosaurus-rex/paint',
  '/printables',
  '/printables/3d-models',
  '/nowhere',
];

/** Renders a page and lets lazy pages and effects settle. */
async function renderPage(path: string) {
  const view = render(
    <RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />,
  );
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
  // Lazy pages show "Loading…" until their chunk arrives.
  for (let i = 0; i < 40 && view.container.querySelector('main [role="status"]'); i++) {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 50));
    });
  }
  return view.container;
}

function headingProblems(root: HTMLElement): string[] {
  const headings = [...root.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6')];
  const problems: string[] = [];
  const h1s = headings.filter((heading) => heading.tagName === 'H1');
  if (h1s.length !== 1) problems.push(`expected one h1, found ${h1s.length}`);
  let previous = 0;
  for (const heading of headings) {
    const level = Number(heading.tagName[1]);
    if (level > previous + 1) {
      problems.push(`h${level} "${heading.textContent?.trim()}" skips a level after h${previous}`);
    }
    if (!heading.textContent?.trim()) problems.push(`empty h${level}`);
    previous = level;
  }
  return problems;
}

/**
 * A picture with alt="" is decorative only when something next to it already names it: text in
 * the same link, button or card, or a label on its container.
 */
function unnamedDecorativeImages(root: HTMLElement): string[] {
  return [...root.querySelectorAll('img[alt=""]')]
    .filter((img) => {
      for (let node = img.parentElement, depth = 0; node && depth < 4; node = node.parentElement) {
        depth++;
        if (node.getAttribute('aria-label') || node.getAttribute('aria-labelledby')) return false;
        if (node.getAttribute('aria-hidden') === 'true') return false;
        if (node.textContent?.trim()) return false;
      }
      return true;
    })
    .map((img) => img.outerHTML.slice(0, 120));
}

async function seriousProblems(root: HTMLElement): Promise<string[]> {
  const results = await axe.run(root, { rules: { 'color-contrast': { enabled: false } } });
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map((violation) => `${violation.id}: ${violation.nodes.map((n) => n.html).join(' | ')}`);
}

describe.each<Level>(['expert', 'easy'])('accessibility at the %s Level', (level) => {
  beforeEach(() => {
    useSavedState.getState().updateSettings({ level });
    // Settings are checked as a grown-up sees them, past the Parent gate.
    useParentGate.getState().unlock();
  });
  afterEach(() => {
    useParentGate.getState().lock();
    useSavedState.getState().resetAll();
  });

  it.each(PAGES)(
    '%s has no serious problems',
    async (path) => {
      const root = await renderPage(path);

      expect(await seriousProblems(root)).toEqual([]);

      expect(headingProblems(root)).toEqual([]);

      // Landmarks: a banner with the main navigation, one main, and a footer.
      expect(root.querySelectorAll('header nav[aria-label="Main"]')).toHaveLength(1);
      expect(root.querySelectorAll('main#main')).toHaveLength(1);
      expect(root.querySelectorAll('footer')).toHaveLength(1);

      // Every picture has alt text, or is decorative next to text that names it (§11.3).
      expect([...root.querySelectorAll('img:not([alt])')].map((img) => img.outerHTML)).toEqual([]);
      expect(unnamedDecorativeImages(root)).toEqual([]);
    },
    20_000,
  );
});

describe('while playing', () => {
  afterEach(() => useSavedState.getState().resetAll());

  it.each(GAMES.map((game) => game.id))(
    '%s has no serious problems, and every draggable piece is a button',
    async (id) => {
      const root = await renderPage(`/games/${id}`);
      await userEvent.click(screen.getByRole('button', { name: /Start/ }));
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
      });
      expect(root.querySelector('[data-game]')).not.toBeNull();
      expect(await seriousProblems(root)).toEqual([]);
      expect(headingProblems(root)).toEqual([]);
      expect([...root.querySelectorAll('img:not([alt])')].map((img) => img.outerHTML)).toEqual([]);
      expect(unnamedDecorativeImages(root)).toEqual([]);
      // Drag-and-drop always has a tap-then-tap path, which works with the keyboard (drag.ts).
      for (const piece of root.querySelectorAll('[data-drag-id]')) {
        expect(piece.tagName, piece.outerHTML.slice(0, 120)).toBe('BUTTON');
      }
    },
    20_000,
  );

  it('the Big quiz has no serious problems after an answer', async () => {
    const root = await renderPage('/quiz');
    const answers = screen.getByRole('list', { name: 'Answers' });
    await userEvent.click(within(answers).getAllByRole('button')[0]!);
    expect(await seriousProblems(root)).toEqual([]);
    expect(headingProblems(root)).toEqual([]);
  });
});
