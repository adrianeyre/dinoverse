/**
 * Sound (PRD §8.9, A1–A5): global mute and volume, Creature sounds with their Honesty label,
 * and ambient soundscapes on the world map. Media playback and speech are spied on, since a
 * headless browser has no speakers.
 */
import type { Page } from '@playwright/test';
import { expect, test } from './test';
import { REX, collectErrors, passGate } from './helpers';

/** Records every media play() (with its file and volume) and every speak() call. */
async function spyOnSound(page: Page) {
  await page.addInitScript(() => {
    const log: { plays: { src: string; volume: number }[]; spoken: string[] } = {
      plays: [],
      spoken: [],
    };
    (window as unknown as { soundLog: typeof log }).soundLog = log;
    HTMLMediaElement.prototype.play = function play(this: HTMLMediaElement) {
      log.plays.push({ src: this.src, volume: this.volume });
      return Promise.resolve();
    };
    if ('speechSynthesis' in window) {
      window.speechSynthesis.speak = (utterance: SpeechSynthesisUtterance) => {
        log.spoken.push(utterance.text);
      };
    }
  });
}

const soundLog = (page: Page) =>
  page.evaluate(
    () =>
      (
        window as unknown as {
          soundLog: { plays: { src: string; volume: number }[]; spoken: string[] };
        }
      ).soundLog,
  );

const muteButton = (page: Page) => page.getByRole('button', { name: 'Mute', exact: true });

test('the Mute button is always in the header and is remembered after a reload (A4)', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(muteButton(page)).toBeVisible();
  await expect(muteButton(page)).toHaveAttribute('aria-pressed', 'false');
  const box = (await muteButton(page).boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(48);
  expect(box.height).toBeGreaterThanOrEqual(48);
  await muteButton(page).click();
  await expect(muteButton(page)).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(muteButton(page)).toHaveAttribute('aria-pressed', 'true');
  await page.goto(REX);
  await expect(muteButton(page)).toHaveAttribute('aria-pressed', 'true');
  expect(errors).toEqual([]);
});

test('a Creature page offers its call and footsteps with the Honesty label (A1)', async ({
  page,
}) => {
  await spyOnSound(page);
  await page.goto(REX);
  const sounds = page.getByRole('region', { name: 'What did it sound like?', exact: true });
  await expect(sounds).toBeVisible();
  await expect(sounds.getByText('Scientists are not sure what it sounded like.')).toHaveCount(2);
  await expect(
    sounds.getByRole('link', { name: /^How do scientists know\? ?\(about sound\)$/ }).first(),
  ).toHaveAttribute('href', /about-science#sound/);

  await sounds.getByRole('button', { name: 'Hear its call', exact: true }).click();
  const { plays } = await soundLog(page);
  expect(plays).toHaveLength(1);
  expect(plays[0]!.src).toMatch(/audio\/creatures\/tyrannosaurus-rex-call\.mp3$/);
  expect(plays[0]!.volume).toBeCloseTo(0.8);

  const response = await page.request.get(plays[0]!.src);
  expect(response.ok()).toBe(true);
});

test('Mute silences Creature sounds and name pronunciations (A4)', async ({ page }) => {
  await spyOnSound(page);
  await page.goto(REX);
  await muteButton(page).click();
  const sounds = page.getByRole('region', { name: 'What did it sound like?', exact: true });
  await expect(sounds.getByRole('button', { name: 'Hear its call', exact: true })).toBeDisabled();
  await page
    .getByRole('button', { name: /Tyrannosaurus rex/ })
    .first()
    .click();
  const { plays, spoken } = await soundLog(page);
  expect(plays).toEqual([]);
  expect(spoken).toEqual([]);
});

test('the volume set in Settings is remembered and used for every sound (A4)', async ({ page }) => {
  await spyOnSound(page);
  await page.goto('/settings');
  await passGate(page);
  const slider = page.getByRole('slider', { name: /Volume/ });
  await expect(slider).toHaveValue('80');
  await slider.fill('40');
  await page.reload();
  await page.goto(REX);
  await page.goto('/settings');
  await passGate(page);
  await expect(page.getByRole('slider', { name: /Volume/ })).toHaveValue('40');

  await page.goto(REX);
  await page
    .getByRole('region', { name: 'What did it sound like?', exact: true })
    .getByRole('button', { name: 'Hear its footsteps', exact: true })
    .click();
  const { plays } = await soundLog(page);
  expect(plays.at(-1)!.volume).toBeCloseTo(0.4);
});

test('world map ambience is off by default, and plays a region’s loop once switched on (A2)', async ({
  page,
}) => {
  const ambientRequests: string[] = [];
  page.on('request', (request) => {
    if (request.url().includes('/audio/ambient/')) ambientRequests.push(request.url());
  });
  await page.goto('/');
  await page.getByRole('button', { name: /^Europe\b/ }).click();
  await page.waitForTimeout(300);
  expect(ambientRequests).toEqual([]);

  await page.goto('/settings');
  await passGate(page);
  const ambience = page.getByRole('switch', { name: /World map ambience/ });
  await expect(ambience).not.toBeChecked();
  await ambience.check();

  await page.goto('/');
  const loading = page.waitForRequest(/audio\/ambient\/coast\.mp3$/);
  await page.getByRole('button', { name: /^Europe\b/ }).click();
  const request = await loading;
  expect((await request.response())!.ok()).toBe(true);
});
