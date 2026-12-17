import { expect, test } from './test';
import { REX, collectErrors } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('Design a dinosaur: build, name, save, reopen and delete a creation (C1, C3)', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await page.getByRole('link', { name: /Design a dinosaur/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Design a dinosaur' })).toBeVisible();

  await page
    .getByRole('group', { name: 'Head' })
    .getByRole('button', { name: /Horned/ })
    .click();
  await page.getByRole('group', { name: 'Tail' }).getByRole('button', { name: /Club/ }).click();
  await page
    .getByRole('group', { name: 'Colour', exact: true })
    .getByRole('button', { name: 'Teal', exact: true })
    .click();
  await page.getByRole('textbox', { name: 'Name' }).fill('Clubby');
  await page.getByRole('button', { name: /Save to my Journal/ }).click();

  await expect(page).toHaveURL(/localhost:\d+\/create\/creation-/);
  await expect(page.getByRole('status')).toHaveText('Saved to your Journal!');
  // A saved creation has no page file of its own, so the server answers like GitHub Pages: a 404
  // status with 404.html, which boots the app. That is the one 404 this test allows.
  const reloaded = await page.reload();
  expect(reloaded?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1, name: 'Change Clubby' })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Clubby: a teal dinosaur/ })).toBeVisible();

  await page.getByRole('button', { name: /Delete/ }).click();
  await page.getByRole('button', { name: 'Yes, delete it' }).click();
  await expect(page).toHaveURL(/localhost:\d+\/journal/);
  const saved = await page.evaluate(() => localStorage.getItem('dinoverse'));
  expect(saved).not.toContain('Clubby');
  const pageNotFound =
    'Failed to load resource: the server responded with a status of 404 (Not Found)';
  expect(errors.filter((error) => error !== pageNotFound)).toEqual([]);
  expect(errors.filter((error) => error === pageNotFound)).toHaveLength(1);
});

test('Colour it in: tapping the T. rex paints a part, and the painting saves (C2)', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(REX);
  await page.getByRole('link', { name: /Colour it in/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Colour in T. rex' })).toBeVisible();
  const canvas = page.locator('canvas[data-framed="true"]');
  await expect(canvas).toBeAttached({ timeout: 30_000 });
  await expect(page.getByRole('progressbar')).toHaveCount(0, { timeout: 30_000 });

  await page
    .getByRole('group', { name: '1. Pick a colour' })
    .getByRole('button', { name: 'Blue', exact: true })
    .click();
  // The model is framed in the middle of the stage, so its middle is the body.
  const box = (await canvas.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(canvas).not.toHaveAttribute('data-painted', '');
  await expect(page.getByRole('status')).toHaveText(/: Blue$/);

  await page.getByRole('button', { name: 'Tail: not coloured yet' }).click();
  await expect(canvas).toHaveAttribute('data-painted', /tail/);
  await page.getByRole('button', { name: /Save to my Journal/ }).click();
  await expect(page).toHaveURL(/painting=painting-/);
  const saved = JSON.parse((await page.evaluate(() => localStorage.getItem('dinoverse')))!);
  expect(saved.state.progress.paintings[0]).toMatchObject({
    creatureId: 'tyrannosaurus-rex',
    colours: expect.objectContaining({ tail: '#3a6fd1' }),
  });
  expect(errors).toEqual([]);
});
