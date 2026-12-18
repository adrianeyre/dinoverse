import { expect, type Page } from '@playwright/test';

export const REX = '/creatures/tyrannosaurus-rex';

export type Vec = [number, number, number];

export async function camera(page: Page) {
  const data = await page.locator('canvas').evaluate((canvas) => ({ ...canvas.dataset }));
  const parse = (value?: string) => (value ?? '').split(',').map(Number) as Vec;
  return {
    position: parse(data.cameraPosition),
    target: parse(data.cameraTarget),
    distance: Number(data.cameraDistance),
    minDistance: Number(data.minDistance),
    maxDistance: Number(data.maxDistance),
  };
}

export async function openViewer(page: Page) {
  await page.goto(REX);
  await expect(page.locator('canvas[data-framed="true"]')).toBeAttached({ timeout: 30_000 });
  await expect(page.getByRole('progressbar')).toHaveCount(0, { timeout: 30_000 });
}

export const distance = (a: Vec, b: Vec) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Collects console errors and uncaught exceptions. */
export function collectErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

/** Answers the Parent gate's multiplication question (PRD P3). */
export async function passGate(page: Page) {
  const label = await page.getByText(/What is \d+ × \d+\?/).textContent();
  const [, a, b] = /What is (\d+) × (\d+)/.exec(label!)!;
  await page.getByLabel(/What is/).fill(String(Number(a) * Number(b)));
  await page.getByRole('button', { name: 'Unlock' }).click();
}
