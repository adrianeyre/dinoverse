/**
 * Shared Playwright test with a fixed "desktop" device profile, so the LOD choice (§10.4) does not
 * depend on how many CPU cores the machine running the tests happens to have. Tests that need a
 * light device call `useLightDevice(page)` before navigating.
 */
import { test as base, type Page } from '@playwright/test';

export { expect } from '@playwright/test';

export const test = base.extend({
  page: async ({ page }, provide) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8, configurable: true });
      Object.defineProperty(navigator, 'deviceMemory', { get: () => 8, configurable: true });
    });
    await provide(page);
  },
});

export async function useLightDevice(page: Page) {
  // Runs after the default profile's init script, so it wins.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2, configurable: true });
  });
}
