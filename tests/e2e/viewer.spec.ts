import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { expect, test, useLightDevice } from './test';
import { REX, camera, collectErrors, distance, openViewer, passGate } from './helpers';

/** Keep the camera still unless a test is about auto-rotate. */
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

async function stageCentre(page: Page) {
  // Centre the stage on screen, as a child would, so the pinned footer never sits over the point.
  const stage = page.getByTestId('viewer-stage');
  await stage.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  const box = (await stage.boundingBox())!;
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

test.describe('rendering (V1, V6, V7)', () => {
  test('renders the T. rex GLB in a large panel without errors', async ({ page }) => {
    const errors = collectErrors(page);
    await openViewer(page);
    const box = (await page.locator('canvas').boundingBox())!;
    expect(box.width).toBeGreaterThan(600);
    expect(box.height).toBeGreaterThan(300);
    // Something other than the backdrop was drawn in the middle of the canvas.
    const screenshot = await page.getByTestId('viewer-stage').screenshot();
    expect(screenshot.byteLength).toBeGreaterThan(20_000);
    expect(errors).toEqual([]);
  });

  test('shows download progress while the model loads, and the page stays usable', async ({
    page,
  }) => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    await page.route('**/models/t-rex-life.glb', async (route) => {
      await gate;
      await route.continue();
    });
    await page.goto(REX);
    const progress = page.getByRole('progressbar', { name: /Loading T\. rex/ });
    await expect(progress).toBeVisible({ timeout: 30_000 });
    await expect(progress).toHaveAttribute('aria-valuenow', /\d+/);
    // The rest of the page works while the model downloads.
    await expect(page.getByRole('heading', { name: 'Did you know?' })).toBeVisible();
    await page.getByRole('link', { name: 'Settings' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
    await page.goBack();
    release();
    await expect(page.locator('canvas[data-framed="true"]')).toBeAttached({ timeout: 30_000 });
    await expect(page.getByRole('progressbar')).toHaveCount(0);
  });
});

test.describe('controls (V2–V5)', () => {
  test('mouse: left-drag rotates, right-drag pans, the wheel zooms', async ({ page }) => {
    await openViewer(page);
    const centre = await stageCentre(page);
    const start = await camera(page);

    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down();
    await page.mouse.move(centre.x + 150, centre.y, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(600);
    const rotated = await camera(page);
    expect(distance(rotated.position, start.position)).toBeGreaterThan(1);
    expect(distance(rotated.target, start.target)).toBeLessThan(0.01);

    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down({ button: 'right' });
    await page.mouse.move(centre.x + 60, centre.y + 30, { steps: 10 });
    await page.mouse.up({ button: 'right' });
    await page.waitForTimeout(600);
    const panned = await camera(page);
    expect(distance(panned.target, rotated.target)).toBeGreaterThan(0.1);

    await page.mouse.move(centre.x, centre.y);
    await page.mouse.wheel(0, -400);
    await page.waitForTimeout(600);
    expect((await camera(page)).distance).toBeLessThan(panned.distance);
  });

  test('touch: one finger rotates, two fingers pan and pinch zooms', async ({ browser }) => {
    const context = await browser.newContext({
      hasTouch: true,
      reducedMotion: 'reduce',
      viewport: { width: 1024, height: 900 },
    });
    const page = await context.newPage();
    await openViewer(page);
    const centre = await stageCentre(page);
    const cdp = await context.newCDPSession(page);
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      points: { x: number; y: number }[],
    ) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: points.map((p, id) => ({
          x: p.x,
          y: p.y,
          id,
          radiusX: 2,
          radiusY: 2,
          force: 1,
        })),
      });

    const start = await camera(page);
    await touch('touchStart', [centre]);
    for (let i = 1; i <= 10; i++) await touch('touchMove', [{ x: centre.x + i * 15, y: centre.y }]);
    await touch('touchEnd', []);
    await page.waitForTimeout(600);
    const rotated = await camera(page);
    expect(distance(rotated.position, start.position)).toBeGreaterThan(1);

    // Pinch out: fingers move apart, which zooms in.
    const a = { x: centre.x - 40, y: centre.y };
    const b = { x: centre.x + 40, y: centre.y };
    await touch('touchStart', [a, b]);
    for (let i = 1; i <= 10; i++) {
      await touch('touchMove', [
        { x: a.x - i * 12, y: a.y },
        { x: b.x + i * 12, y: b.y },
      ]);
    }
    await touch('touchEnd', []);
    await page.waitForTimeout(600);
    const pinched = await camera(page);
    expect(pinched.distance).toBeLessThan(rotated.distance);

    // Two-finger drag pans the target.
    await touch('touchStart', [a, b]);
    for (let i = 1; i <= 10; i++) {
      await touch('touchMove', [
        { x: a.x + i * 8, y: a.y + i * 4 },
        { x: b.x + i * 8, y: b.y + i * 4 },
      ]);
    }
    await touch('touchEnd', []);
    await page.waitForTimeout(600);
    expect(distance((await camera(page)).target, pinched.target)).toBeGreaterThan(0.05);
    await context.close();
  });

  test('keyboard: arrows orbit, + and - zoom, with a visible focus state', async ({ page }) => {
    await openViewer(page);
    const stage = page.getByTestId('viewer-stage');
    // The last toolbar button is Save a picture (enabled once the model has loaded).
    const save = page.getByRole('button', { name: /Save a picture/ });
    await expect(save).toBeEnabled();
    await save.focus();
    await page.keyboard.press('Tab');
    await expect(stage).toBeFocused();
    const outline = await stage.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).toBe('solid');

    const start = await camera(page);
    await page.keyboard.press('ArrowLeft');
    const left = await camera(page);
    expect(distance(left.position, start.position)).toBeGreaterThan(1);
    expect(left.distance).toBeCloseTo(start.distance, 1);
    await page.keyboard.press('ArrowUp');
    const up = await camera(page);
    expect(up.position[1]).not.toBeCloseTo(left.position[1], 2);
    await page.keyboard.press('+');
    const zoomedIn = await camera(page);
    expect(zoomedIn.distance).toBeLessThan(up.distance);
    await page.keyboard.press('-');
    expect((await camera(page)).distance).toBeGreaterThan(zoomedIn.distance);
  });

  test('zoom and pan limits keep the model in view', async ({ page }) => {
    test.setTimeout(120_000);
    await openViewer(page);
    const centre = await stageCentre(page);
    const start = await camera(page);
    await page.mouse.move(centre.x, centre.y);

    for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 3000);
    await page.waitForTimeout(800);
    const far = await camera(page);
    expect(far.distance).toBeLessThanOrEqual(far.maxDistance + 0.01);

    for (let i = 0; i < 10; i++) await page.mouse.wheel(0, -3000);
    await page.waitForTimeout(800);
    const near = await camera(page);
    expect(near.distance).toBeGreaterThanOrEqual(near.minDistance - 0.01);

    // Pan as far as possible in every direction; the target stays near the model's middle.
    for (const [dx, dy] of [
      [600, 0],
      [-1200, 0],
      [0, 600],
      [0, -1200],
    ]) {
      await page.mouse.move(centre.x, centre.y);
      await page.mouse.down({ button: 'right' });
      await page.mouse.move(centre.x + dx!, centre.y + dy!, { steps: 8 });
      await page.mouse.up({ button: 'right' });
      await page.waitForTimeout(500);
      const { target } = await camera(page);
      expect(distance(target, start.target)).toBeLessThan(5);
    }

    // Drag downwards hard: the camera never goes under the ground.
    await page.mouse.move(centre.x, centre.y - 100);
    await page.mouse.down();
    await page.mouse.move(centre.x, centre.y + 400, { steps: 20 });
    await page.mouse.up();
    await page.waitForTimeout(500);
    expect((await camera(page)).position[1]).toBeGreaterThan(0);
  });

  test('Reset view returns the camera to its starting position', async ({ page }) => {
    await openViewer(page);
    const start = await camera(page);
    await page.getByTestId('viewer-stage').focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('+');
    expect(distance((await camera(page)).position, start.position)).toBeGreaterThan(1);
    await page.getByRole('button', { name: /Reset view/ }).click();
    await page.waitForTimeout(300);
    const reset = await camera(page);
    expect(distance(reset.position, start.position)).toBeLessThan(0.05);
    expect(distance(reset.target, start.target)).toBeLessThan(0.05);
  });
});

test.describe('Life / Fossil toggle (V8)', () => {
  test('switches models, keeps the camera, and downloads only the active model', async ({
    page,
  }) => {
    const glbs: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('.glb')) glbs.push(new URL(request.url()).pathname);
    });
    await openViewer(page);
    // The Life model downloads first; the Fossil model may only follow as an idle preload.
    expect(glbs[0]).toBe('/models/t-rex-life.glb');
    expect(glbs.filter((url) => !url.endsWith('t-rex-fossil.glb'))).toEqual([
      '/models/t-rex-life.glb',
    ]);

    await page.getByTestId('viewer-stage').focus();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('+');
    const before = await camera(page);

    await page.getByRole('button', { name: /Fossil/ }).click();
    await expect(page.getByRole('button', { name: /Fossil/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect.poll(() => glbs).toContain('/models/t-rex-fossil.glb');
    await expect(page.getByRole('button', { name: 'Skull: show fact' })).toBeVisible({
      timeout: 30_000,
    });
    const after = await camera(page);
    expect(distance(after.position, before.position)).toBeLessThan(0.05);
  });
});

test.describe('hotspots (V12)', () => {
  test('markers are keyboard reachable, labelled, and show a fact that can be read aloud', async ({
    page,
  }) => {
    await openViewer(page);
    for (const label of ['Teeth', 'Arms', 'Legs', 'Tail']) {
      await expect(page.getByRole('button', { name: `${label}: show fact` })).toBeAttached();
    }
    await page.getByTestId('viewer-stage').focus();
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-hotspot'));
    expect(['teeth', 'arms', 'legs', 'tail']).toContain(focused);
    await page.keyboard.press('Enter');
    const panel = page.getByRole('complementary');
    await expect(panel.getByRole('heading')).toBeVisible();
    await expect(panel.getByRole('button', { name: /Read aloud/ })).toBeVisible();
  });

  test('markers follow the model as it rotates, and dim when hidden behind it', async ({
    page,
  }) => {
    await openViewer(page);
    const arms = page.getByRole('button', { name: 'Arms: show fact' });
    await expect(arms).toHaveAttribute('data-occluded', 'false');
    const before = (await arms.boundingBox())!;
    await page.getByTestId('viewer-stage').focus();
    for (let i = 0; i < 16; i++) await page.keyboard.press('ArrowLeft');
    await expect(arms).toHaveAttribute('data-occluded', 'true');
    const after = (await arms.boundingBox())!;
    expect(Math.abs(after.x - before.x) + Math.abs(after.y - before.y)).toBeGreaterThan(20);
    await expect
      .poll(() => arms.evaluate((el) => Number(getComputedStyle(el).opacity)))
      .toBeLessThan(0.5);
  });
});

test.describe('labels and habitat', () => {
  test('Labels hides and shows the hotspot labels', async ({ page }) => {
    await openViewer(page);
    const labels = page.getByRole('button', { name: /Labels/ });
    await expect(page.getByRole('button', { name: 'Arms: show fact' })).toBeAttached();
    await labels.click();
    await expect(labels).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('[data-hotspot]')).toHaveCount(0);
    await labels.click();
    await expect(page.getByRole('button', { name: 'Arms: show fact' })).toBeAttached();
  });

  test('Habitat stands the Creature in its self-hosted habitat photo, and turns off again', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const photos: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/images/habitats/')) photos.push(new URL(request.url()).pathname);
    });
    await openViewer(page);
    const canvas = page.locator('canvas');
    expect(photos).toEqual([]);
    await page.getByRole('button', { name: /Habitat/ }).click();
    await expect(canvas).toHaveAttribute('data-habitat', 'forest', { timeout: 60_000 });
    expect(photos).toEqual(['/images/habitats/forest-4k.jpg']);
    await expect(page.getByTestId('habitat-caption')).toContainText('Conifer forest');
    await page.getByRole('button', { name: /Habitat/ }).click();
    await expect(canvas).not.toHaveAttribute('data-habitat', /.+/);
    expect(errors).toEqual([]);
  });
});

test.describe('auto-rotate (V10)', () => {
  test('turns slowly on open, pauses on interaction and resumes afterwards', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await openViewer(page);
    const a = await camera(page);
    await page.waitForTimeout(1000);
    const b = await camera(page);
    const turning = distance(a.position, b.position);
    expect(turning).toBeGreaterThan(0.01);

    await page.getByTestId('viewer-stage').focus();
    await page.keyboard.press('ArrowLeft');
    // Let damping settle, then the camera stays (almost) still while paused.
    await page.waitForTimeout(1500);
    const paused1 = await camera(page);
    await page.waitForTimeout(1000);
    const paused2 = await camera(page);
    expect(distance(paused1.position, paused2.position)).toBeLessThan(turning * 0.3);

    // It resumes after a few seconds without interaction.
    await page.waitForTimeout(2500);
    const resumed1 = await camera(page);
    await page.waitForTimeout(1000);
    const resumed2 = await camera(page);
    expect(distance(resumed1.position, resumed2.position)).toBeGreaterThan(turning * 0.5);
  });

  test('stays off when reduced motion is on', async ({ page }) => {
    await openViewer(page);
    const a = await camera(page);
    await page.waitForTimeout(1200);
    const b = await camera(page);
    expect(distance(a.position, b.position)).toBeLessThan(0.01);
  });

  test('stays off when the setting is off', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/settings');
    await passGate(page);
    await page.getByRole('switch', { name: /Spin Creatures slowly/ }).uncheck();
    await openViewer(page);
    const a = await camera(page);
    await page.waitForTimeout(1200);
    const b = await camera(page);
    expect(distance(a.position, b.position)).toBeLessThan(0.01);
  });
});

test.describe('model loading performance (#43)', () => {
  test('preloads the Fossil model when idle, after the Life model', async ({ page }) => {
    const glbs: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('.glb')) glbs.push(new URL(request.url()).pathname);
    });
    await openViewer(page);
    await expect
      .poll(() => glbs, { timeout: 15_000 })
      .toEqual(['/models/t-rex-life.glb', '/models/t-rex-fossil.glb']);
    await expect(page.locator('link[rel="prefetch"][href$="t-rex-fossil.glb"]')).toHaveCount(1);
  });

  test('uses the lighter LOD models on a light device', async ({ page }) => {
    await useLightDevice(page);
    const glbs: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('.glb')) glbs.push(new URL(request.url()).pathname);
    });
    await openViewer(page);
    expect(glbs[0]).toBe('/models/t-rex-life-lod.glb');
  });

  test('reports a frame rate and starts at high quality', async ({ page }) => {
    await openViewer(page);
    const canvas = page.locator('canvas[data-framed="true"]');
    await expect(canvas).toHaveAttribute('data-quality', 'high');
    await expect
      .poll(async () => Number(await canvas.getAttribute('data-fps')), {
        timeout: 15_000,
      })
      .toBeGreaterThan(0);
  });
});

test.describe('Save a picture (V14)', () => {
  test('saves a PNG of the current view, made in the browser with no uploads', async ({ page }) => {
    const glbs: string[] = [];
    page.on('request', (request) => {
      if (request.url().endsWith('.glb')) glbs.push(new URL(request.url()).pathname);
    });
    await openViewer(page);
    // Let the idle Fossil preload finish first, so it is not mistaken for an upload.
    await expect.poll(() => glbs, { timeout: 15_000 }).toContain('/models/t-rex-fossil.glb');
    await page.waitForLoadState('networkidle');

    const requests: string[] = [];
    page.on('request', (request) => {
      if (/^https?:/.test(request.url())) requests.push(`${request.method()} ${request.url()}`);
    });
    const downloading = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Save a picture', exact: true }).click();
    const download = await downloading;
    expect(download.suggestedFilename()).toBe('dinoverse-tyrannosaurus-rex-life.png');
    await expect(page.getByText('Picture saved! Look in your downloads.')).toBeVisible();

    const file = readFileSync((await download.path())!);
    expect([...file.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(file.byteLength).toBeGreaterThan(10_000);
    // The PNG is as big as the canvas's drawing buffer (IHDR width and height).
    const size = await page
      .locator('canvas[data-framed="true"]')
      .evaluate((canvas: HTMLCanvasElement) => [canvas.width, canvas.height]);
    expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual(size);
    expect(requests).toEqual([]);
  });
});

test.describe('animation playback (V11)', () => {
  const animated = readFileSync('tests/fixtures/animated/animated-block.glb');
  /** Serves the animated test model (clips "Idle" and "Walk") in place of the T. rex. */
  const serveAnimatedModel = (page: Page) =>
    page.route('**/models/t-rex-life.glb', (route) =>
      route.fulfill({ body: animated, contentType: 'model/gltf-binary' }),
    );
  const canvas = (page: Page) => page.locator('canvas[data-framed="true"]');
  const clipTime = async (page: Page) =>
    Number(await canvas(page).getAttribute('data-animation-time'));

  test('shows no controls for models without animations', async ({ page }) => {
    await openViewer(page);
    await expect(page.getByRole('group', { name: 'Make it move', exact: true })).toHaveCount(0);
  });

  test('under reduced motion nothing moves until Play is pressed; Pause stops it', async ({
    page,
  }) => {
    await serveAnimatedModel(page);
    await openViewer(page);
    const controls = page.getByRole('group', { name: 'Make it move', exact: true });
    await expect(controls).toBeVisible();
    await expect(controls.getByRole('combobox', { name: 'Move', exact: true })).toHaveValue('Idle');
    await expect(canvas(page)).toHaveAttribute('data-animation-clip', 'Idle');
    await page.waitForTimeout(600);
    expect(await clipTime(page)).toBe(0);

    await controls.getByRole('button', { name: 'Play', exact: true }).click();
    await expect.poll(() => clipTime(page)).toBeGreaterThan(0.3);

    await controls.getByRole('button', { name: 'Pause', exact: true }).click();
    const paused = await clipTime(page);
    await page.waitForTimeout(600);
    expect(await clipTime(page)).toBe(paused);

    await controls.getByRole('combobox', { name: 'Move', exact: true }).selectOption('Walk');
    await expect(canvas(page)).toHaveAttribute('data-animation-clip', 'Walk');
  });

  test('plays the idle clip by itself when motion is not reduced', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await serveAnimatedModel(page);
    await openViewer(page);
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
    await expect.poll(() => clipTime(page)).toBeGreaterThan(0.3);
  });
});
