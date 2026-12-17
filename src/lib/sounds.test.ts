import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installFakeAudioContext } from '../test/fake-audio';
import { useSavedState } from './storage/store';
import * as sounds from './sounds';
import {
  TUNES,
  installTapSounds,
  playChime,
  playFinished,
  playReward,
  playTap,
  playVolumeSample,
} from './sounds';

const settings = useSavedState.getState().updateSettings;

describe('UI sound effects (A3)', () => {
  let audio: ReturnType<typeof installFakeAudioContext>;
  beforeEach(() => {
    useSavedState.getState().resetAll();
    audio = installFakeAudioContext();
  });
  afterEach(() => vi.unstubAllGlobals());

  const notes = () => audio.context()?.oscillators ?? [];

  it('plays chimes through the shared master volume, never straight to the speakers', () => {
    playChime('correct');
    const context = audio.context()!;
    expect(notes()).toHaveLength(TUNES.correct.length);
    for (const gain of context.gains.filter((gain) => gain !== context.master)) {
      expect(gain.connections).toEqual([context.master]);
    }
    expect(context.master.gain.value).toBe(0.8);
  });

  it('plays a longer tune for finishing and a sparkle for earning something', () => {
    playChime('finished');
    expect(notes()).toHaveLength(TUNES.finished.length);
    playReward();
    expect(notes()).toHaveLength(TUNES.finished.length + TUNES.reward.length + 1);
  });

  it('picks the reward sparkle only when a Sticker, Badge or Rank was earned', () => {
    expect(sounds.earnedSomething({ badges: [] })).toBe(false);
    expect(sounds.earnedSomething({ stickers: ['rex'], badges: [] })).toBe(true);
    expect(sounds.earnedSomething({ badges: [{}] })).toBe(true);
    expect(sounds.earnedSomething({ badges: [], rankUp: {} })).toBe(true);
    playFinished({ badges: [] });
    expect(notes()).toHaveLength(TUNES.finished.length);
    playFinished({ badges: [{}] });
    expect(notes()).toHaveLength(TUNES.finished.length + TUNES.reward.length + 1);
  });

  it.each([
    ['muted', { muted: true }],
    ['Sound effects are off', { sound: false }],
    ['the volume is 0', { volume: 0 }],
  ])('makes no sound when %s', (_, change) => {
    settings(change);
    playChime('correct');
    playChime('finished');
    playReward();
    playTap();
    expect(notes()).toHaveLength(0);
  });

  it('lets the volume sample play with Sound effects off, but not when muted', () => {
    settings({ sound: false });
    playVolumeSample();
    expect(notes()).toHaveLength(TUNES.correct.length);
    settings({ muted: true });
    playVolumeSample();
    expect(notes()).toHaveLength(TUNES.correct.length);
  });

  it('keeps every sound gentle: soft waves and quiet peaks', () => {
    playChime('correct');
    playChime('finished');
    playReward();
    playTap();
    const context = audio.context()!;
    for (const note of notes()) expect(['sine', 'triangle']).toContain(note.type);
    for (const gain of context.gains.filter((gain) => gain !== context.master)) {
      expect(gain.peak).toBeLessThanOrEqual(0.15);
    }
  });

  it('has no failure or error sound to play', () => {
    const names = Object.keys(sounds).join(' ');
    expect(names).not.toMatch(/wrong|fail|error|buzz/i);
  });

  it('keeps taps quiet and never stacks them', () => {
    playTap();
    playTap();
    expect(notes()).toHaveLength(1);
    const context = audio.context()!;
    context.currentTime = 1;
    playTap();
    expect(notes()).toHaveLength(2);
    // The earlier tick is cut off when a new one starts.
    expect(notes()[0]!.stopped).toBe(0);
    const tapGain = context.gains.at(-1)!;
    expect(tapGain.peak).toBeLessThanOrEqual(0.05);
  });

  it('ticks for button presses, but not disabled buttons or ones marked data-no-tap', () => {
    const uninstall = installTapSounds(document);
    document.body.innerHTML = `
      <button id="plain">Go</button>
      <button id="quiet" data-no-tap><span id="inner">Play</span></button>
      <button id="off" disabled>Off</button>
      <p id="text">Words</p>`;
    const click = (id: string) => document.getElementById(id)!.click();
    click('plain');
    expect(notes()).toHaveLength(1);
    audio.context()!.currentTime = 1;
    click('inner');
    click('off');
    click('text');
    expect(notes()).toHaveLength(1);
    uninstall();
    audio.context()!.currentTime = 2;
    click('plain');
    expect(notes()).toHaveLength(1);
    document.body.innerHTML = '';
  });
});
