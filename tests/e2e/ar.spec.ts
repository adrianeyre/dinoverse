/**
 * AR launcher (#86–#91). Real AR can't open in a test browser, so this checks what the page does
 * around it: desktops get a QR code made without any network request, an Android phone gets the
 * right buttons and the intro cards, and model-viewer and the AR models stay out of the way until
 * they are needed (ADR 0003, ADR 0004). Real-device checks are in docs/ar-device-matrix.md.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { REX } from './helpers';

const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/140 Mobile Safari/537.36';

/** Records the names of scripts and models the page downloads. */
function trackDownloads(page: Page) {
  const urls: string[] = [];
  page.on('request', (request) => urls.push(request.url()));
  return {
    modelViewer: () => urls.some((url) => /\/assets\/ar-viewer-[^/]+\.js$/.test(url)),
    arModels: () => urls.filter((url) => /models\/ar\/.+\.glb$/.test(url)),
  };
}

test('desktops get a QR code of the page instead, made without any network request (#89)', async ({
  page,
}) => {
  const downloads = trackDownloads(page);
  await page.goto(REX);
  await expect(page.getByRole('heading', { name: /Quick facts/ })).toBeVisible();
  const scan = page.getByRole('button', { name: 'Scan to see it in your room', exact: true });
  await scan.scrollIntoViewIfNeeded();
  await expect(scan).toBeVisible();
  await expect(page.getByRole('button', { name: /^Life-size/ })).toHaveCount(0);
  expect(downloads.modelViewer()).toBe(false);

  // From here on, nothing at all may be requested: the QR code is made in the browser.
  await page.waitForLoadState('networkidle');
  const after: string[] = [];
  page.on('request', (request) => after.push(request.url()));
  await scan.click();
  const qr = page.getByTestId('ar-qr');
  await expect(qr).toBeVisible();
  await expect(qr.locator('path')).toHaveAttribute('d', /^M\d+ \d+h\d+/);
  const url = page.url();
  expect(url).toContain('/creatures/tyrannosaurus-rex');
  await expect(qr).toHaveAttribute('data-url', url);
  await page.waitForTimeout(500);
  // The 3D viewer above may still fetch its own model files; anything else would be the QR code.
  const origin = new URL(url).origin;
  // Same-origin blob: URLs are textures the viewer unpacks from a model in memory, not requests.
  const viewerAsset = (request: string) =>
    request.startsWith(`blob:${origin}/`) ||
    (new URL(request).origin === origin &&
      /\/models\/(?!ar\/)[^?]+\.(glb|ktx2|png|jpe?g)$/.test(request));
  expect(after.filter((request) => !viewerAsset(request))).toEqual([]);
  expect(downloads.modelViewer()).toBe(false);
});

test('an Android phone without WebXR gets Life-size buttons and the size text', async ({
  page,
}) => {
  await page.addInitScript((userAgent) => {
    Object.defineProperty(navigator, 'userAgent', { get: () => userAgent, configurable: true });
    // Scene Viewer only: no WebXR, so Table-top size can't be shown at the right scale.
    Object.defineProperty(navigator, 'xr', { get: () => undefined, configurable: true });
  }, ANDROID);
  const downloads = trackDownloads(page);
  await page.goto(REX);
  const panel = page.getByRole('region', { name: /See it in your room/ });
  await panel.scrollIntoViewIfNeeded();
  await expect(panel.getByText('T. rex is about 12 m long, as long as 3 cars.')).toBeVisible();
  await expect(panel.getByRole('group', { name: 'Life view' })).toBeVisible();
  await expect(panel.getByRole('group', { name: 'Fossil view' })).toBeVisible();
  await expect(panel.getByRole('button', { name: /^Life-size/ })).toHaveCount(2);
  await expect(panel.getByRole('button', { name: /^Table-top size/ })).toHaveCount(0);
  // model-viewer is fetched once the panel is in view, but no AR model is downloaded yet.
  await expect.poll(downloads.modelViewer).toBe(true);
  expect(downloads.arModels()).toEqual([]);
});

test('an Android phone sees the safe-play and hint cards before the first launch (#88)', async ({
  page,
}) => {
  await page.addInitScript((userAgent) => {
    Object.defineProperty(navigator, 'userAgent', { get: () => userAgent, configurable: true });
    Object.defineProperty(navigator, 'xr', { get: () => undefined, configurable: true });
  }, ANDROID);
  await page.goto(REX);
  const panel = page.getByRole('region', { name: /See it in your room/ });
  await panel.scrollIntoViewIfNeeded();
  await expect(panel.getByText(/screenshot buttons/)).toBeVisible();
  const life = panel.getByRole('group', { name: 'Life view' });
  await life.getByRole('button', { name: /^Life-size/ }).click();

  const safety = panel.getByRole('complementary', { name: 'Play safe', exact: true });
  await expect(safety).toBeVisible();
  await expect(safety).toContainText('Ask a grown-up, check the space around you');
  await safety.getByRole('button', { name: /^Next/ }).click();
  const hint = panel.getByRole('complementary', { name: 'A tip from Dino the guide', exact: true });
  await expect(hint).toBeVisible();
  await expect(hint).toContainText('Point your camera at the floor and move slowly.');
  await expect(hint.getByRole('button', { name: /I’m ready: open T\. rex/ })).toBeVisible();

  // Not now closes the cards without recording them, so they show again next time.
  await hint.getByRole('button', { name: 'Not now', exact: true }).click();
  await expect(hint).toHaveCount(0);
  await life.getByRole('button', { name: /^Life-size/ }).click();
  await expect(safety).toBeVisible();
});
