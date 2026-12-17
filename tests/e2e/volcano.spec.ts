/**
 * Volcano Maker end to end (#132): make, erupt, name, save to the Journal, reopen unchanged and
 * delete; the fallback without WebGL2; and the page's code only loads when it is opened.
 */
import { expect, test } from './test';
import { collectErrors } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const scene = (page: import('@playwright/test').Page) => page.locator('canvas[data-framed="true"]');

test('make a Volcano, erupt it, save it to the Journal, reopen it unchanged and delete it', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page
    .getByRole('link', { name: /Volcano Maker/ })
    .first()
    .click();
  await expect(page).toHaveURL(/localhost:\d+\/volcano$/);
  await expect(page).toHaveTitle(/Volcano Maker/);
  await expect(page.getByRole('heading', { level: 1, name: 'Volcano Maker' })).toBeVisible();
  await expect(scene(page)).toBeAttached({ timeout: 60_000 });

  // A cinder cone, made taller, with a lava fountain.
  await page.getByRole('button', { name: /Cinder cone/ }).click();
  await expect(scene(page)).toHaveAttribute('data-volcano', /^cinder-cone\//);
  await page.getByRole('tab', { name: 'Shape' }).click();
  const height = page.getByRole('slider', { name: /Height/ });
  await height.focus();
  await page.keyboard.press('End');
  await expect(height).toHaveValue('100');
  await page.getByRole('button', { name: /Erupt!/ }).click();
  await expect(page.getByTestId('volcano-description')).toContainText(/cinder cone/i);

  const before = await scene(page).evaluate((canvas) => ({ ...canvas.dataset }));
  await page.getByRole('textbox', { name: 'Name your Volcano' }).fill('Mount Roar');
  await page.getByRole('button', { name: /Save to my Journal/ }).click();
  await expect(page).toHaveURL(/localhost:\d+\/volcano\/volcano-/);
  await expect(page.getByRole('heading', { level: 1, name: 'Change Mount Roar' })).toBeVisible();
  await expect(page.getByText(/New Badge: Volcanologist/)).toBeVisible();

  // In the Journal, and back again: the same Volcano, down to the generated surface.
  await page.getByRole('link', { name: /My Journal/ }).click();
  const list = page.getByRole('list', { name: 'Volcanoes' });
  await expect(list).toContainText('Mount Roar');
  await page.reload();
  await list.getByRole('link', { name: /Mount Roar/ }).click();
  await expect(page).toHaveTitle(/Volcano Maker: Mount Roar/);
  await expect(scene(page)).toBeAttached({ timeout: 60_000 });
  const after = await scene(page).evaluate((canvas) => ({ ...canvas.dataset }));
  expect(after.volcano).toBe(before.volcano);
  expect(after.surface).toBe(before.surface);
  expect(after.channels).toBe(before.channels);

  await page.getByRole('button', { name: /Delete/ }).click();
  await page.getByRole('button', { name: 'Yes, delete it' }).click();
  await expect(page).toHaveURL(/localhost:\d+\/journal/);
  await expect(page.getByRole('list', { name: 'Volcanoes' })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('dinoverse'))).not.toContain('Mount Roar');
  expect(errors).toEqual([]);
});

test('without WebGL2 it shows the six kinds of volcano as fact cards (V-M8)', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (/webgl/i.test(type)) return null;
      return (original as (...args: unknown[]) => RenderingContext | null).call(
        this,
        type,
        ...rest,
      );
    } as typeof original;
  });
  const errors = collectErrors(page);
  await page.goto('/volcano');
  await expect(page.getByTestId('viewer-fallback')).toContainText(/can't show 3D models/);
  await expect(page.getByRole('list', { name: 'Volcano types' }).getByRole('listitem')).toHaveCount(
    6,
  );
  await expect(page.locator('canvas')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the home page does not load Volcano Maker's code or assets", async ({ page }) => {
  const requests: string[] = [];
  page.on('request', (request) => requests.push(request.url()));
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
  expect(requests.filter((url) => /volcano/i.test(url))).toEqual([]);
});
