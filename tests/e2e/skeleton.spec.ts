/**
 * Skeleton explorer (/skeleton): the HD T. rex skeleton loads in the gallery, every bone label is
 * on screen at once without overlapping, and choosing a bone shows its fact.
 */
import AxeBuilder from '@axe-core/playwright';
import { readFileSync } from 'node:fs';
import { expect, test, useLightDevice } from './test';
import { collectErrors } from './helpers';

const rex = JSON.parse(
  readFileSync(new URL('../../src/data/creatures/tyrannosaurus-rex.json', import.meta.url), 'utf8'),
) as { bones: { id: string; name: string; common?: string }[] };

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

async function openSkeleton(page: import('@playwright/test').Page, path = '/skeleton') {
  await page.goto(path);
  await expect(page.getByTestId('skeleton-stage')).toHaveAttribute('data-loaded', 'true', {
    timeout: 60_000,
  });
}

test('loads the HD skeleton and labels every bone without overlaps', async ({ page }) => {
  const errors = collectErrors(page);
  const models: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.glb')) models.push(new URL(request.url()).pathname);
  });
  await page.setViewportSize({ width: 1400, height: 1100 });
  await openSkeleton(page);
  expect(models).toContain('/models/t-rex-fossil-hd.glb');

  const labels = page.locator('[data-bone-label]:visible');
  await expect(labels).toHaveCount(rex.bones.length);
  const boxes = await labels.evaluateAll((elements) =>
    elements.map((element) => {
      const box = element.getBoundingClientRect();
      return { top: box.top, bottom: box.bottom, left: box.left };
    }),
  );
  for (const a of boxes) {
    for (const b of boxes) {
      if (a === b || Math.abs(a.left - b.left) > 1) continue;
      expect(a.bottom <= b.top + 1 || b.bottom <= a.top + 1).toBe(true);
    }
  }
  expect(errors).toEqual([]);
});

test('choosing a bone in the list shows its fact', async ({ page }) => {
  await openSkeleton(page);
  const femur = rex.bones.find((bone) => bone.id === 'femur')!;
  await page
    .getByRole('list')
    .getByRole('button', { name: new RegExp(`^${femur.name}`) })
    .click();
  await expect(page.getByRole('heading', { name: /^Femur \(Thigh bone\)$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Read aloud/ })).toBeVisible();
});

test('the Bone names button hides and shows the labels', async ({ page }) => {
  await openSkeleton(page);
  const toggle = page.getByRole('button', { name: /Bone names/ });
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-bone-label]:visible')).toHaveCount(0);
  await toggle.click();
  await expect(page.locator('[data-bone-label]:visible')).toHaveCount(rex.bones.length);
});

test('light devices load the lighter skeleton, and narrow screens get numbered dots', async ({
  page,
}) => {
  await useLightDevice(page);
  const models: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.glb')) models.push(new URL(request.url()).pathname);
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await openSkeleton(page);
  expect(models).toContain('/models/t-rex-fossil-lod.glb');
  expect(models).not.toContain('/models/t-rex-fossil-hd.glb');
  await expect(page.locator('[data-bone-label]:visible')).toHaveCount(0);
  await expect(page.locator('[data-compact="true"]')).toHaveCount(1);
});

test('the Creature page links to the skeleton, and the page passes axe', async ({ page }) => {
  await page.goto('/creatures/tyrannosaurus-rex');
  await page.getByRole('link', { name: /Name the bones/ }).click();
  await expect(page.getByRole('heading', { name: 'Skeleton explorer' })).toBeVisible();
  await expect(page.getByTestId('skeleton-stage')).toHaveAttribute('data-loaded', 'true', {
    timeout: 60_000,
  });
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );
  expect(serious.map((violation) => violation.id)).toEqual([]);
});
