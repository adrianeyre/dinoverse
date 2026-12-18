import { readFileSync } from 'node:fs';
import { expect, test } from './test';
import { REX, collectErrors, passGate } from './helpers';

test('progress export, reset and import gives back the same progress (R5, R6)', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto(REX);
  await expect(page.getByRole('heading', { level: 1, name: /Tyrannosaurus rex/ })).toBeVisible();
  await page.goto('/settings');
  await passGate(page);
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoverse')!).state);
  expect(before.progress.creaturesMet).toContain('tyrannosaurus-rex');

  const downloading = page.waitForEvent('download');
  await page.getByRole('button', { name: /Export progress/ }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^dinoverse-progress-\d{4}-\d{2}-\d{2}\.json$/);
  const file = (await download.path())!;
  expect(JSON.parse(readFileSync(file, 'utf8'))).toMatchObject({ app: 'dinoverse', version: 10 });

  await page.getByRole('button', { name: /Reset progress/ }).click();
  await page.getByRole('button', { name: 'Yes, reset progress' }).click();
  const cleared = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoverse')!).state);
  expect(cleared.progress.creaturesMet).toEqual([]);

  await page.getByLabel(/Import progress/).setInputFiles(file);
  await expect(page.getByRole('status').filter({ hasText: 'Progress restored' })).toBeVisible();
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('dinoverse')!).state);
  expect(after).toEqual(before);
  expect(errors).toEqual([]);
});
