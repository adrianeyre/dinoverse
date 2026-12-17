import { expect, test } from './test';
import { REX, collectErrors } from './helpers';

test('without WebGL the viewer shows the static image and the page still works (V13)', async ({
  page,
}) => {
  // Simulate a browser with WebGL disabled.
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
  const scripts: string[] = [];
  page.on('request', (request) => {
    if (request.resourceType() === 'script') scripts.push(request.url());
  });

  await page.goto(REX);
  const fallback = page.getByTestId('viewer-fallback');
  await expect(fallback).toBeVisible();
  await expect(fallback.getByText(/can't show 3D models/)).toBeVisible();
  const image = fallback.getByRole('img', { name: /Tyrannosaurus rex standing side-on/ });
  await expect(image).toBeVisible();
  expect(
    await image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
  ).toBe(true);
  await expect(page.locator('canvas')).toHaveCount(0);

  // The rest of the Creature page still works.
  await expect(page.getByRole('heading', { name: 'Did you know?' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Quick facts' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Read all the facts/ })).toBeVisible();
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();

  expect(scripts.filter((url) => /Scene-/.test(url))).toEqual([]);
  expect(errors).toEqual([]);
});
