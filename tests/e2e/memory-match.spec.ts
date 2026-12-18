import type { Page } from '@playwright/test';
import { expect, test } from './test';

/** Where the board is, and how far the page has scrolled. */
async function measure(page: Page) {
  return page.evaluate(() => {
    const board = document.querySelector('ul[aria-label="Cards"]')!.getBoundingClientRect();
    const footer =
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue('--site-footer-height'),
      ) || 0;
    return {
      scrollY: window.scrollY,
      top: board.top,
      bottom: board.bottom,
      limit: window.innerHeight - footer,
    };
  });
}

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 390, height: 844 },
]) {
  test(`Memory Match fits on one ${viewport.width}×${viewport.height} screen and never jumps`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto('#/games/memory-match');
    await page.getByRole('button', { name: 'Start' }).click();
    await expect(page.getByRole('button', { name: /^Card 1, face down$/ })).toBeVisible();
    await page.evaluate(() => window.scrollTo(0, 0));

    const start = await measure(page);
    expect(start.scrollY).toBe(0);
    expect(start.top).toBeGreaterThanOrEqual(0);
    expect(start.bottom).toBeLessThanOrEqual(start.limit);

    // Two cards that may or may not match: either way nothing on the screen may move.
    const board = page.getByRole('list', { name: 'Cards' }).locator(':scope > li > button');
    await board.nth(0).click();
    expect(await measure(page)).toEqual(start);
    await board.nth(1).click();
    expect(await measure(page)).toEqual(start);
    // The pair turns back (or stays matched) after a moment.
    await page.waitForTimeout(2300);
    expect(await measure(page)).toEqual(start);
  });
}
