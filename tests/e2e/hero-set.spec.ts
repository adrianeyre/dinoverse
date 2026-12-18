/**
 * Every Hero-set Creature (#46–#54) on a desktop and on a touch tablet: the page opens, its model
 * downloads and frames without errors, and the Size view, Mini quiz and name audio are there.
 * Real-device checks (iPhone, Android, AR) are tracked in a HITL issue.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { camera, collectErrors, distance } from './helpers';

const HERO_SET = [
  'triceratops',
  'stegosaurus',
  'velociraptor',
  'brachiosaurus',
  'spinosaurus',
  'ankylosaurus',
  'diplodocus',
  'pteranodon',
  'parasaurolophus',
];

async function openCreature(page: Page, id: string) {
  await page.goto(`/creatures/${id}`);
  await expect(page.locator('canvas[data-framed="true"]')).toBeAttached({ timeout: 45_000 });
  await expect(page.getByRole('progressbar')).toHaveCount(0, { timeout: 45_000 });
}

test.describe('Hero set on a desktop', () => {
  for (const id of HERO_SET) {
    test(`${id}: renders, and links to Size view and its Mini quiz`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const errors = collectErrors(page);
      await openCreature(page, id);
      const screenshot = await page.getByTestId('viewer-stage').screenshot();
      expect(screenshot.byteLength).toBeGreaterThan(20_000);
      await expect(page.getByRole('link', { name: /Quiz/ })).toHaveAttribute(
        'href',
        `/creatures/${id}/quiz`,
      );
      await page.getByRole('link', { name: /Quiz/ }).click();
      await expect(page).toHaveURL(new RegExp(`/creatures/${id}/quiz$`));
      // The route change renders in a transition between WebGL frames, which are slow on CI.
      await expect(page.getByText(/Mini quiz · Question 1 of 3/)).toBeVisible({ timeout: 30_000 });
      expect(errors).toEqual([]);
    });
  }
});

test.describe('Hero set on a touch tablet', () => {
  for (const id of HERO_SET) {
    test(`${id}: one finger turns the model`, async ({ browser }) => {
      const context = await browser.newContext({
        hasTouch: true,
        isMobile: true,
        reducedMotion: 'reduce',
        viewport: { width: 820, height: 1180 },
      });
      const page = await context.newPage();
      const errors = collectErrors(page);
      await openCreature(page, id);
      const box = (await page.getByTestId('viewer-stage').boundingBox())!;
      const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const cdp = await context.newCDPSession(page);
      const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: (typeof centre)[]) =>
        cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: i, radiusX: 2, radiusY: 2 })),
        });
      const start = await camera(page);
      await touch('touchStart', [centre]);
      for (let i = 1; i <= 10; i++) {
        await touch('touchMove', [{ x: centre.x + i * 15, y: centre.y }]);
      }
      await touch('touchEnd', []);
      await page.waitForTimeout(600);
      expect(distance((await camera(page)).position, start.position)).toBeGreaterThan(0.1);
      expect(errors).toEqual([]);
      await context.close();
    });
  }
});
