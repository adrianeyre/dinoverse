import { expect, test } from './test';
import { REX, passGate } from './helpers';

test('a Creature page prints without navigation or the 3D canvas, with a still picture (C7)', async ({
  page,
}) => {
  await page.goto(REX);
  await expect(page.locator('canvas')).toBeAttached({ timeout: 30_000 });
  await expect(page.getByTestId('print-picture')).toBeHidden();

  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('navigation', { name: 'Main' })).toBeHidden();
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeHidden();
  await expect(page.locator('canvas')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Read aloud' })).toBeHidden();
  const picture = page.getByTestId('print-picture').getByRole('img', {
    name: /Tyrannosaurus rex standing side-on/,
  });
  await expect(picture).toBeVisible();
  expect(
    await picture.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0),
  ).toBe(true);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Did you know?' })).toBeVisible();
  // Black text on white paper.
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    'rgb(255, 255, 255)',
  );
  // Nothing runs off the side of the page.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  for (const format of ['A4', 'Letter']) {
    const pdf = await page.pdf({ format, preferCSSPageSize: true });
    expect(pdf.byteLength).toBeGreaterThan(1000);
  }
});

test('Printables prints only the chosen colouring pages and card sheets (C4, C5)', async ({
  page,
}) => {
  await page.goto('/printables');
  await passGate(page);
  await page.getByRole('button', { name: 'Clear' }).click();
  await page.getByRole('checkbox', { name: 'Stegosaurus' }).check();
  await page.getByRole('checkbox', { name: 'Triceratops' }).check();

  await page.emulateMedia({ media: 'print' });
  await expect(page.getByText('What to print', { exact: true })).toBeHidden();
  await expect(page.getByRole('button', { name: /Print/ })).toBeHidden();
  await expect(page.getByRole('region', { name: /^Colouring page:/ })).toHaveCount(2);
  await expect(page.getByRole('img', { name: /outline drawing of Stegosaurus/ })).toBeVisible();

  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('radio', { name: /Trading-card sheet/ }).check();
  await page.emulateMedia({ media: 'print' });
  const card = page.getByRole('article', { name: 'Fact card: Stegosaurus' });
  await expect(card).toBeVisible();
  const box = (await card.boundingBox())!;
  // 63 × 88 mm at 96 px per inch.
  expect(Math.round(box.width)).toBeCloseTo(238, -1);
  expect(Math.round(box.height)).toBeCloseTo(333, -1);
});
