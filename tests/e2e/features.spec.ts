import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { REX, collectErrors, passGate } from './helpers';
import credits from '../../src/data/credits.json' with { type: 'json' };

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

/** A fake on-device voice, so read-aloud can be checked on machines with no voices. */
async function fakeVoices(page: Page) {
  await page.addInitScript(() => {
    const spoken: { text: string; rate: number }[] = [];
    (window as unknown as { spoken: typeof spoken }).spoken = spoken;
    const voice = { name: 'Local', lang: 'en-GB', voiceURI: 'local', localService: true };
    const synth = {
      getVoices: () => [voice, { ...voice, voiceURI: 'remote', localService: false }],
      speak: (u: { text: string; rate: number }) => spoken.push({ text: u.text, rate: u.rate }),
      cancel: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    // The real utterance only accepts real voice objects, so fake it too.
    class Utterance {
      rate = 1;
      lang = '';
      voice: unknown = null;
      constructor(public text: string) {}
    }
    Object.defineProperty(window, 'speechSynthesis', { value: synth });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: Utterance });
  });
}

test('the Creature profile shows facts, labels and credits, and switches Level', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(REX);
  await expect(page.getByRole('heading', { level: 1, name: /Tyrannosaurus rex/ })).toBeVisible();
  await expect(page.getByText('ty-RAN-oh-SAW-rus REX')).toBeVisible();
  await expect(page.getByText('Speed (estimated)')).toBeVisible();
  await expect(page.getByText(/Model by Joel Anderson/)).toBeVisible();
  await expect(page.getByText(/artist’s best guess/)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Meet its neighbours' })).toBeVisible();
  await expect(page.locator('ul[data-level="expert"]')).toBeVisible();
  expect(errors).toEqual([]);
});

test('tapping the name plays the recorded pronunciation', async ({ page }) => {
  const audio: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.mp3')) audio.push(new URL(request.url()).pathname);
  });
  await page.goto(REX);
  await page.getByRole('button', { name: /Tyrannosaurus rex/ }).click();
  await expect.poll(() => audio).toEqual(['/audio/names/tyrannosaurus-rex.mp3']);
});

test('without its Piper voice, read-aloud uses only the local voice, at the saved speed, and is remembered', async ({
  page,
}) => {
  // The Piper voice cannot be downloaded (ADR 0007), so the device's own voice reads instead.
  const voiceRequests: string[] = [];
  await page.route('https://huggingface.co/**', (route) => {
    voiceRequests.push(route.request().url());
    return route.abort();
  });
  await fakeVoices(page);
  await page.goto(REX);
  await page.getByRole('button', { name: 'Slow' }).click();
  await page.getByRole('button', { name: 'Read fact 1 aloud' }).click();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { spoken: unknown[] }).spoken))
    .toEqual([{ text: expect.stringMatching(/strongest bites/), rate: 0.7 }]);
  // It tried the default British male voice first.
  expect(voiceRequests[0]).toMatch(/en_GB-northern_english_male-medium/);
  await page.reload();
  await expect(page.getByRole('button', { name: 'Slow' })).toHaveAttribute('aria-pressed', 'true');
});

test('the Mini quiz gives gentle feedback and celebrates at the end', async ({ page }) => {
  await page.goto(REX);
  await page.getByRole('link', { name: /Quiz/ }).click();
  await expect(page).toHaveURL(/localhost:\d+\/creatures\/tyrannosaurus-rex\/quiz$/);
  await page.getByRole('button', { name: 'It ate plants', exact: true }).click();
  await expect(page.getByText('Not quite, have another go.')).toBeVisible();
  await page.getByRole('button', { name: 'It ate meat', exact: true }).click();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByRole('button', { name: 'Two', exact: true }).click();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByRole('button', { name: 'Late Cretaceous', exact: true }).click();
  await page.getByRole('button', { name: 'See how I did' }).click();
  await expect(page.getByRole('heading', { name: 'You got 3 out of 3 right!' })).toBeVisible();
});

test('Browse searches, filters and keeps Favourites after a reload', async ({ page }) => {
  await page.goto('/browse');
  await page.getByLabel(/Search by name/).fill('rex');
  await expect(page.getByRole('link', { name: /T\. rex/ })).toBeVisible();
  await page.getByRole('button', { name: /Flying/ }).click();
  await expect(page.getByRole('heading', { name: 'No Creatures match that' })).toBeVisible();
  await page.getByRole('button', { name: 'Clear filters' }).first().click();
  await page.getByRole('button', { name: 'Add T. rex to Favourites' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Favourites', exact: true }).click();
  await expect(page.getByRole('link', { name: /T\. rex/ })).toBeVisible();
  await page.getByRole('link', { name: /T\. rex/ }).click();
  await expect(page).toHaveURL(/localhost:\d+\/creatures\/tyrannosaurus-rex$/);
});

test('Settings sit behind the Parent gate, survive a reload, and relock on the next visit', async ({
  page,
}) => {
  await page.goto('/settings');
  await expect(page.getByLabel(/Explorer’s name/)).toHaveCount(0);
  await passGate(page);
  await page.getByLabel(/Explorer’s name/).fill('Sam');
  await page.getByRole('radio', { name: 'Easy' }).check();
  await page.reload();
  await expect(page.getByLabel(/Explorer’s name/)).toHaveCount(0);
  await page.goto('./');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Welcome, Explorer Sam!' }),
  ).toBeVisible();
  await page.goto(REX);
  await expect(page.locator('ul[data-level="easy"]')).toBeVisible();
});

test('Credits show source links only after the Parent gate', async ({ page }) => {
  await page.goto('/credits');
  await expect(page.getByText(/kept only in this browser/)).toBeVisible();
  // The footer's design credit is the one link outside the gate (ADR 0004 exception).
  await expect(page.locator('a[href^="http"]:not([data-testid="footer-design"])')).toHaveCount(0);
  await passGate(page);
  const fromSketchfab = credits.filter((c) => c.sourceUrl?.startsWith('https://sketchfab.com/'));
  await expect(page.locator('a[href^="https://sketchfab.com/"]')).toHaveCount(fromSketchfab.length);
  // Every Credit links its licence text, as CC BY attribution requires (#106).
  await expect(page.locator('a[href^="https://creativecommons.org/"]')).toHaveCount(credits.length);
});

test('the size view compares with references and re-frames the camera', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${REX}/size`);
  await expect(page.getByTestId('size-sentence')).toHaveText('About 3 times as tall as a child.');
  await expect(page.getByText('As long as 3 cars.')).toBeVisible();
  const canvas = page.locator('[data-testid="size-stage"] canvas');
  await expect(canvas).toHaveAttribute('data-items', 'child,tyrannosaurus-rex', {
    timeout: 30_000,
  });
  const childWidth = Number(await canvas.getAttribute('data-frame-width'));
  await page.getByRole('button', { name: /Bus/ }).click();
  await expect(page.getByTestId('size-sentence')).toHaveText(
    'About 1.5 times as long as a double-decker bus.',
  );
  await expect(canvas).toHaveAttribute('data-items', 'bus,tyrannosaurus-rex');
  expect(Number(await canvas.getAttribute('data-frame-width'))).toBeGreaterThan(childWidth);
  await expect(page.getByTestId('model-credit')).toHaveText('Model by Rene Koh (ReneKoh)');
  // The drawn T. rex is exactly its recorded 12.3 m long, and the bus model its 7.9 m, after
  // the row has changed.
  await expect
    .poll(async () => JSON.parse((await canvas.getAttribute('data-measured')) ?? '{}').bus, {
      timeout: 30_000,
    })
    .toBeTruthy();
  const measured = JSON.parse((await canvas.getAttribute('data-measured'))!);
  expect(measured['tyrannosaurus-rex'][0]).toBeCloseTo(12.3, 1);
  expect(measured['tyrannosaurus-rex'][1]).toBeGreaterThan(3);
  expect(measured['tyrannosaurus-rex'][1]).toBeLessThan(4.5);
  expect(measured.bus[0]).toBeCloseTo(7.9, 1);
  expect(measured.bus[1]).toBeCloseTo(4.1, 1);
  expect(errors).toEqual([]);
});

test("the size view shows and hides the Creature's habitat", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(`${REX}/size`);
  const canvas = page.locator('[data-testid="size-stage"] canvas');
  await expect(canvas).toHaveAttribute('data-items', 'child,tyrannosaurus-rex', {
    timeout: 30_000,
  });
  const toggle = page.getByRole('button', { name: /Show habitat/ });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(canvas).not.toHaveAttribute('data-habitat', /.+/);
  await toggle.click();
  const hide = page.getByRole('button', { name: /Hide habitat/ });
  await expect(hide).toHaveAttribute('aria-pressed', 'true');
  await expect(canvas).toHaveAttribute('data-habitat', /.+/, { timeout: 30_000 });
  await expect(page.getByTestId('habitat-caption')).toContainText('Habitat:');
  await hide.click();
  await expect(page.getByRole('button', { name: /Show habitat/ })).toBeVisible();
  await expect(canvas).not.toHaveAttribute('data-habitat', /.+/);
  await expect(page.getByTestId('habitat-caption')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the lineup sorts Creatures and loads the lighter LOD models', async ({ page }) => {
  const glbs: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.glb')) glbs.push(new URL(request.url()).pathname);
  });
  await page.goto('/lineup?with=tyrannosaurus-rex');
  await page.getByRole('button', { name: 'Weight' }).click();
  await expect(page).toHaveURL(/sort=weight/);
  await expect(page.getByRole('table')).toContainText('T. rex');
  await expect.poll(() => glbs, { timeout: 30_000 }).toContain('/models/t-rex-life-lod.glb');
  expect(glbs).not.toContain('/models/t-rex-life.glb');
});

test('a grown-up can read the frame rate on any device with ?fps', async ({ page }) => {
  await page.goto(`${REX}`);
  await expect(page.locator('canvas[data-framed="true"]')).toBeAttached({ timeout: 30_000 });
  await expect(page.getByTestId('fps-readout')).toHaveCount(0);
  // A grown-up opens the address directly, so load it fresh.
  await page.goto(`${REX}?fps`);
  await page.reload();
  await expect(page.getByTestId('fps-readout')).toContainText(
    /\d+ fps · lowest \d+ · quality (high|low)/,
    {
      timeout: 30_000,
    },
  );
  await page.goto('/lineup?fps');
  await page.reload();
  await expect(page.getByTestId('fps-readout')).toContainText(/\d+ fps/, { timeout: 30_000 });
});
