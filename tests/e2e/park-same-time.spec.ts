import { expect, test } from './test';
import { REX, collectErrors } from './helpers';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('"Who lived at the same time?" opens from a Creature page and links on', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto(REX);
  await page.getByRole('link', { name: 'Who lived at the same time?' }).click();
  await expect(
    page.getByRole('heading', { level: 1, name: 'Who lived at the same time as T. rex?' }),
  ).toBeVisible();
  // Which Creatures make the top three changes as the roster grows, so check the kind of fact.
  await expect(
    page.getByText(/^T\. rex lived closer in time to us than to .+!$/).first(),
  ).toBeVisible();
  await page
    .getByRole('list', { name: 'Lived at the same time as T. rex' })
    .getByRole('link', { name: /Triceratops/ })
    .click();
  await expect(page.getByRole('heading', { level: 1, name: /Triceratops/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test('My Dino Park keeps a carnivore out of the meadow and remembers the layout', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('dinoverse')) return;
    const earned = '2026-12-14';
    localStorage.setItem(
      'dinoverse',
      JSON.stringify({
        version: 6,
        state: {
          progress: {
            stickers: [
              { id: 'tyrannosaurus-rex', earned },
              { id: 'triceratops', earned },
            ],
          },
        },
      }),
    );
  });
  await page.goto('/park');
  await expect(page.getByRole('heading', { level: 1, name: 'My Dino Park' })).toBeVisible();

  await page.getByRole('button', { name: 'T. rex', exact: true }).click();
  await page.getByRole('button', { name: 'Put T. rex in the Herbivore meadow' }).click();
  await expect(page.getByRole('status')).toContainText('T. rex is a carnivore');
  await expect(
    page.getByRole('button', { name: 'T. rex in the Carnivore enclosure' }),
  ).toBeVisible();

  // Drag Triceratops into the meadow. The tray and the whole scene must both be on screen.
  await page.setViewportSize({ width: 1280, height: 1200 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const scene = page.getByTestId('park-scene');
  const box = (await scene.boundingBox())!;
  const trike = page.getByRole('button', { name: 'Triceratops', exact: true });
  const from = (await trike.boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.25, box.y + box.height * 0.7, { steps: 10 });
  await page.mouse.up();
  await expect(
    page.getByRole('button', { name: 'Triceratops in the Herbivore meadow' }),
  ).toBeVisible();

  await page.reload();
  await expect(
    page.getByRole('button', { name: 'T. rex in the Carnivore enclosure' }),
  ).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Triceratops in the Herbivore meadow' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
