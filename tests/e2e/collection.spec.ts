import { expect, test } from './test';
import { REX } from './helpers';
import badgesJson from '../../src/data/badges.json' with { type: 'json' };

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const BADGE_COUNT = badgesJson.length;

test('a Mini quiz fills a Sticker slot, wins Badges and a new Rank, and the Journal shows it', async ({
  page,
}) => {
  await page.goto(REX);
  await page.getByRole('link', { name: /Quiz/ }).click();
  await page.getByRole('button', { name: 'It ate meat', exact: true }).click();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByRole('button', { name: 'Two', exact: true }).click();
  await page.getByRole('button', { name: 'Next question' }).click();
  await page.getByRole('button', { name: 'Late Cretaceous', exact: true }).click();
  await page.getByRole('button', { name: 'See how I did' }).click();
  const rewards = page.getByRole('status', { name: 'New rewards' });
  await expect(rewards).toContainText('You earned the T. rex Sticker!');
  await expect(rewards).toContainText('Hooray! You are now a Fossil Hunter!');

  await page.goto('/collection');
  await expect(page.getByText(/^1 of \d+ found$/)).toBeVisible();
  await expect(page.getByText(`2 of ${BADGE_COUNT} won`)).toBeVisible();
  await expect(page.getByRole('heading', { name: /Your Rank Fossil Hunter/ })).toBeVisible();
  await page.getByRole('link', { name: 'My Journal' }).click();
  await expect(page).toHaveURL(/localhost:\d+\/journal$/);
  await expect(page.getByRole('list', { name: 'Personal bests' })).toContainText(
    'T. rex Mini quiz',
  );

  await page.goto('/collection');
  await page.getByRole('list', { name: 'Stickers' }).getByRole('link', { name: 'T. rex' }).click();
  await expect(page).toHaveURL(/localhost:\d+\/creatures\/tyrannosaurus-rex$/);
});

test('the streak grows on the next day and restarts kindly after a missed day', async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date(2026, 11, 14, 10, 0));
  await page.goto('/');
  await expect(
    page.getByText('Day 1 of your streak! Come back tomorrow to make it 2.'),
  ).toBeVisible();

  await page.clock.setFixedTime(new Date(2026, 11, 15, 10, 0));
  await page.reload();
  await expect(page.getByText(/You have visited 2 days in a row/)).toBeVisible();

  await page.clock.setFixedTime(new Date(2026, 11, 19, 10, 0));
  await page.reload();
  await expect(page.getByText(/Welcome back! A fresh streak starts today/)).toBeVisible();
  await expect(page.getByText(/miss/i)).toHaveCount(0);
});
