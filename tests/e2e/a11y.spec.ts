/**
 * Accessibility pass (#99, PRD P2, §11.3): axe finds no serious or critical problems on the main
 * pages, the key flows work with the keyboard alone, focus is visible, and the site follows the
 * device's reduced-motion and contrast settings.
 */
import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import { expect, test } from './test';
import { REX, passGate } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

/**
 * Runs axe on the whole page and returns only serious and critical problems.
 *
 * The pinned footer is put back in the page's flow while axe runs. Pinned, it sits over whatever
 * content happens to be at the bottom of the first screen, so target-size would pass or fail
 * depending on where a control lands, not on the control. What the pinned footer may cover is
 * tested on its own below (WCAG 2.4.11, "nothing focused ... hides behind the pinned footer").
 */
async function seriousProblems(page: Page) {
  const footer = page.getByTestId('site-footer');
  const pinned = (await footer.count()) > 0;
  if (pinned) await footer.evaluate((bar) => bar.style.setProperty('position', 'static'));
  // Switching to high contrast starts colour transitions. Even at 0.01ms each one keeps its old
  // colour until the next frame, which a busy CI runner can hold back, so let them finish first.
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
    .analyze();
  if (pinned) await footer.evaluate((bar) => bar.style.removeProperty('position'));
  return results.violations
    .filter((violation) => violation.impact === 'serious' || violation.impact === 'critical')
    .map(
      (violation) =>
        `${violation.id} (${violation.impact}): ${violation.nodes
          .slice(0, 5)
          .map((node) => node.target.join(' '))
          .join(', ')}`,
    );
}

/** Presses Tab until `target` has focus, as a keyboard-only user would. */
async function tabTo(page: Page, target: Locator, max = 80) {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    if (await target.evaluate((element) => element === document.activeElement)) return;
  }
  throw new Error(`Could not reach ${target} with the Tab key`);
}

/** True when the focused element draws a visible focus ring (§11.2). */
const focusRingVisible = (page: Page) =>
  page.evaluate(() => {
    const style = getComputedStyle(document.activeElement!);
    return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2;
  });

async function openSettings(page: Page) {
  await page.goto('/settings');
  await passGate(page);
  await expect(page.getByLabel(/Explorer’s name/)).toBeVisible();
}

test.describe('axe finds no serious or critical problems', () => {
  const pages: [string, string, RegExp][] = [
    ['Home', '/', /Welcome/],
    ['Browse', '/browse', /Browse Creatures/],
    ['a Creature page', REX, /Tyrannosaurus rex/],
    ['a Mini quiz', '/creatures/tyrannosaurus-rex/quiz', /./],
    ['the Big quiz', '/quiz', /./],
    ['the Games hub', '/games', /Games/],
    ['Volcano Maker', '/volcano', /Volcano Maker/],
    ['About the science', '/about-science', /About the science/],
    ['Credits', '/credits', /Credits/],
  ];

  for (const [name, path, heading] of pages) {
    test(`on ${name}`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
      expect(await seriousProblems(page)).toEqual([]);
    });
  }

  test('on a game while playing', async ({ page }) => {
    await page.goto('/games/diet-sorting');
    await page.getByRole('button', { name: /Start/ }).click();
    await expect(page.getByRole('list', { name: 'Creatures to sort' })).toBeVisible();
    expect(await seriousProblems(page)).toEqual([]);
  });

  test('on Settings, past the Parent gate', async ({ page }) => {
    await openSettings(page);
    expect(await seriousProblems(page)).toEqual([]);
  });

  test('in high contrast', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce', contrast: 'more' });
    for (const path of ['/', REX, '/about-science']) {
      await page.goto(path);
      await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await seriousProblems(page)).toEqual([]);
    }
  });

  test('at the Easy Level', async ({ page }) => {
    await openSettings(page);
    await page.getByRole('radio', { name: 'Easy' }).check();
    for (const path of ['/', REX, '/about-science']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await seriousProblems(page)).toEqual([]);
    }
  });
});

test.describe('keyboard only', () => {
  test('the skip link jumps past the navigation to the page', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    expect(await focusRingVisible(page)).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main')).toBeFocused();
  });

  test('moves round the site with the main navigation, with a visible focus ring', async ({
    page,
  }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await tabTo(page, nav.getByRole('link', { name: 'Browse' }));
    expect(await focusRingVisible(page)).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: /Browse Creatures/ })).toBeVisible();
    // With 200 Creatures, a keyboard user searches rather than tabbing past them all.
    await tabTo(page, page.getByLabel(/Search by name/));
    await page.keyboard.type('rex');
    await tabTo(page, page.getByRole('link', { name: /T\. rex/ }).first());
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: /Tyrannosaurus rex/ })).toBeVisible();
  });

  test('answers a quiz question', async ({ page }) => {
    await page.goto('/creatures/tyrannosaurus-rex/quiz');
    const answers = page.getByRole('list', { name: 'Answers' });
    const first = answers.getByRole('button').filter({ hasNotText: /^$/ }).first();
    await tabTo(page, first);
    expect(await focusRingVisible(page)).toBe(true);
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-feedback]')).toHaveAttribute(
      'data-feedback',
      /correct|try-again/,
    );
  });

  test('plays the drag-and-drop Diet Sorting game by choosing a card, then a basket', async ({
    page,
  }) => {
    await page.goto('/games/diet-sorting');
    await tabTo(page, page.getByRole('button', { name: /Start/ }));
    await page.keyboard.press('Enter');
    const cards = page
      .getByRole('list', { name: 'Creatures to sort' })
      .locator('button[aria-pressed]');
    await tabTo(page, cards.first());
    await page.keyboard.press('Enter');
    await expect(cards.first()).toHaveAttribute('aria-pressed', 'true');
    // Any basket: a wrong one is gently refused, a right one takes the card.
    await tabTo(page, page.getByRole('button', { name: /in the .* basket/ }).first());
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-game="diet-sorting"] p[role="status"]')).not.toBeEmpty();
  });

  test('passes the Parent gate and switches on the dyslexia-friendly font', async ({ page }) => {
    await page.goto('/settings');
    const label = await page.getByText(/What is \d+ × \d+\?/).textContent();
    const [, a, b] = /What is (\d+) × (\d+)/.exec(label!)!;
    await tabTo(page, page.getByLabel(/What is/));
    await page.keyboard.type(String(Number(a) * Number(b)));
    await page.keyboard.press('Enter');
    const font = page.getByRole('switch', { name: /Dyslexia-friendly letters/ });
    await tabTo(page, font);
    await page.keyboard.press('Space');
    await expect(page.locator('html')).toHaveAttribute('data-font', 'dyslexic');
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).fontFamily))
      .toMatch(/OpenDyslexic/);
    await expect
      .poll(() => page.evaluate(() => document.fonts.check('16px OpenDyslexic')))
      .toBe(true);
  });

  test('follows an Honesty label to the matching part of About the science', async ({ page }) => {
    await page.goto(REX);
    const honesty = page.getByRole('region', { name: 'What scientists are not sure about' });
    await tabTo(page, honesty.getByRole('link', { name: /about colour/ }));
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { level: 1, name: 'About the science' })).toBeVisible();
    await expect(page.locator('section#colour')).toBeFocused();
    await expect(page.locator('section#colour')).toBeInViewport();
  });
});

test.describe('device settings (P2)', () => {
  test('reduced motion turns animations off, and a grown-up can turn them back on', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'true');
    const duration = () =>
      page.evaluate(
        () => getComputedStyle(document.querySelector('a.button, button')!).transitionDuration,
      );
    expect(parseFloat(await duration())).toBeLessThan(0.01);

    await openSettings(page);
    await page.getByRole('switch', { name: /Less movement/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'false');
    await page.goto('/');
    expect(parseFloat(await duration())).toBeGreaterThan(0.05);
  });

  test('without a device preference, motion and contrast stay normal', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference', contrast: 'no-preference' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-reduced-motion', 'false');
    await expect(page.locator('html')).not.toHaveAttribute('data-contrast', 'high');
  });

  test('high contrast follows the device and changes the colours', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce', contrast: 'more' });
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe('rgb(0, 0, 0)');
  });
});

test.describe('site footer and its dialogs (ADR 0006)', () => {
  test('a policy dialog passes axe, traps focus, and closes with Escape back to its button', async ({
    page,
  }) => {
    await page.goto('/');
    const opener = page.getByRole('button', { name: 'Accessibility' });
    await opener.click();
    const dialog = page.getByRole('dialog', { name: 'Accessibility Statement' });
    await expect(dialog.getByText(/WCAG\) 2\.2 at Level AA/)).toBeVisible();
    expect(await seriousProblems(page)).toEqual([]);

    // Focus never reaches the page behind the modal dialog (it is inert). Past the last control,
    // Chromium moves focus to its own toolbar, leaving the page's activeElement on <body>.
    for (let i = 0; i < 8; i++) {
      await page.keyboard.press('Tab');
      const behind = await page.evaluate(() => {
        const active = document.activeElement;
        return !!active && active !== document.body && !active.closest('dialog');
      });
      expect(behind).toBe(false);
    }
    await dialog.getByRole('button', { name: 'Close Accessibility Statement' }).focus();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test('nothing focused with the keyboard hides behind the pinned footer (WCAG 2.4.11)', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    const footer = page.getByTestId('site-footer');
    await expect(footer).toHaveCSS('position', 'sticky');
    for (let i = 0; i < 50; i++) {
      await page.keyboard.press('Tab');
      const obscured = await page.evaluate(() => {
        const active = document.activeElement;
        const bar = document.querySelector('[data-testid="site-footer"]')!;
        if (!active || active === document.body || bar.contains(active)) return false;
        return active.getBoundingClientRect().bottom > bar.getBoundingClientRect().top + 1;
      });
      expect(obscured).toBe(false);
    }
  });
});
