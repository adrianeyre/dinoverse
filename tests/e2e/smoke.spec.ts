import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { REX, collectErrors, passGate } from './helpers';

/** The T. rex card in Home's "Meet a Creature" grid (Dino of the Day may link to it too). */
const meetRex = (page: Page) =>
  page.getByRole('region', { name: 'Meet a Creature' }).getByRole('link', { name: /T\. rex/ });

test('the home page shows the Dinoverse landing page', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('./');
  await expect(page).toHaveTitle('Dinoverse: Explore Dinosaurs in 3D and AR');
  await expect(page.getByRole('heading', { level: 1, name: /Welcome to Dinoverse/ })).toBeVisible();
  await expect(meetRex(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test('navigates between routes with real paths (ADR 0009)', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/localhost:\d+\/settings$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await page.getByRole('link', { name: 'Credits' }).click();
  await expect(page).toHaveURL(/localhost:\d+\/credits$/);
  await page.getByRole('link', { name: 'Home' }).click();
  await meetRex(page).click();
  await expect(page).toHaveURL(/localhost:\d+\/creatures\/tyrannosaurus-rex$/);
});

test('an old hash link opens the same page at its path (ADR 0009)', async ({ page }) => {
  await page.goto('/#/creatures/tyrannosaurus-rex/quiz');
  await expect(page).toHaveURL(/localhost:\d+\/creatures\/tyrannosaurus-rex\/quiz$/);
  await page.goto('/#/credits');
  await expect(page).toHaveURL(/localhost:\d+\/credits$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Credits' })).toBeVisible();
});

test('a deep link loads the right route directly and after a refresh', async ({ page }) => {
  await page.goto(REX);
  const heading = page.getByRole('heading', { level: 1, name: 'Tyrannosaurus rex' });
  await expect(heading).toBeVisible();
  await page.reload();
  await expect(heading).toBeVisible();
});

test('the home page does not load three.js', async ({ page }) => {
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });
  await page.goto('./');
  await page.waitForLoadState('networkidle');
  expect(scripts.length).toBeGreaterThan(0);
  expect(scripts.filter((url) => /Scene-|three/.test(url))).toEqual([]);

  await meetRex(page).click();
  await expect.poll(() => scripts.some((url) => /Scene-/.test(url))).toBe(true);
});

test('every request stays on our own origin, and the font is self-hosted', async ({
  page,
  baseURL,
}) => {
  const origin = new URL(baseURL!).origin;
  const external: string[] = [];
  const fonts: string[] = [];
  page.on('request', (request) => {
    // Same-origin blob: URLs are textures unpacked from a model in memory, not network requests.
    const url = request.url();
    if (!url.startsWith(origin) && !url.startsWith('data:') && !url.startsWith(`blob:${origin}/`)) {
      external.push(request.url());
    }
    if (request.resourceType() === 'font') fonts.push(request.url());
  });
  await page.goto(REX);
  await expect(page.locator('canvas[data-framed="true"]')).toBeAttached({ timeout: 30_000 });
  await page.waitForLoadState('networkidle');
  expect(external).toEqual([]);
  expect(fonts.length).toBeGreaterThan(0);
  expect(fonts.every((url) => /^\/assets\/(nunito|baloo-2)-/.test(url.slice(origin.length)))).toBe(
    true,
  );
  expect(await page.evaluate(() => document.fonts.check('20px Nunito'))).toBe(true);
});

test('buttons and links have 48×48px tap targets and a visible focus ring', async ({ page }) => {
  await page.goto(REX);
  const targets = page.locator('main button:visible, header a:visible');
  const count = await targets.count();
  expect(count).toBeGreaterThan(4);
  for (let i = 0; i < count; i++) {
    const box = await targets.nth(i).boundingBox();
    expect(box!.width, await targets.nth(i).innerText()).toBeGreaterThanOrEqual(48);
    expect(box!.height, await targets.nth(i).innerText()).toBeGreaterThanOrEqual(48);
  }
  const reset = page.getByRole('button', { name: /Reset view/ });
  await reset.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  const outline = await reset.evaluate((el) => {
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: parseFloat(style.outlineWidth) };
  });
  expect(outline.style).toBe('solid');
  expect(outline.width).toBeGreaterThanOrEqual(3);
});

test('high contrast is switched on by one attribute on <html>', async ({ page }) => {
  await page.goto('/settings');
  await passGate(page);
  await page.getByRole('switch', { name: /High contrast/ }).check();
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
  const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(background).toBe('rgb(0, 0, 0)');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-contrast', 'high');
});

test('animations are turned off under prefers-reduced-motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const duration = await page
    .getByRole('region', { name: 'Meet a Creature' })
    .getByRole('link', { name: /T\. rex/ })
    .evaluate((el) => parseFloat(getComputedStyle(el.closest('article')!).transitionDuration));
  expect(duration).toBeLessThan(0.001);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  // The page follows the device a moment after it changes, so wait for the new value.
  await expect
    .poll(() =>
      page
        .getByRole('region', { name: 'Meet a Creature' })
        .getByRole('link', { name: /T\. rex/ })
        .evaluate((el) => parseFloat(getComputedStyle(el.closest('article')!).transitionDuration)),
    )
    .toBeGreaterThan(0.1);
});

test('saved state lives under one localStorage key', async ({ page }) => {
  await page.goto('/settings');
  await passGate(page);
  await page.getByRole('radio', { name: 'Easy' }).check();
  const keys = await page.evaluate(() => Object.keys(localStorage));
  expect(keys).toEqual(['dinoverse']);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoverse')!));
  expect(saved.version).toBe(10);
  expect(saved.state.settings.level).toBe('easy');
});
