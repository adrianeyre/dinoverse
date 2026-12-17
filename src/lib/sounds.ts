/**
 * Gentle, synthesised UI sounds (A3, #94): a soft tick for taps, chimes for right answers and
 * finishing, and a sparkle for earning a Sticker or Badge. No files, no network (ADR 0004).
 *
 * Only happy sounds exist: there are no failure buzzers (PRD Q4), so a wrong answer is silent.
 * Everything plays through the shared audio helper, so it follows mute and volume, and is silent
 * when the "Sound effects" setting is off.
 */
import { audioLevels, audioOutput, resumeAudio } from './audio/engine';

type Wave = OscillatorType;

interface Note {
  frequency: number;
  /** Seconds after now. */
  at: number;
  /** Seconds the note rings for. */
  length: number;
  /** Peak loudness before the master volume (0–1). Keep these small. */
  peak: number;
  wave?: Wave;
  /** Glide to this frequency over the note, for a soft "tock". */
  glideTo?: number;
}

/** The effects output, or null when effects should be silent. */
function effectsOutput() {
  const { muted, effects, volume } = audioLevels();
  if (muted || !effects || volume === 0) return null;
  return audioOutput();
}

function play(notes: Note[], output = effectsOutput()): OscillatorNode[] {
  if (!output) return [];
  const { context, master } = output;
  const now = context.currentTime;
  return notes.map(({ frequency, at, length, peak, wave = 'sine', glideTo }) => {
    const start = now + at;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (glideTo) oscillator.frequency.exponentialRampToValueAtTime(glideTo, start + length);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(peak, start + Math.min(0.02, length / 4));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + length + 0.02);
    return oscillator;
  });
}

/** The tunes, as data so tests can check they stay gentle. */
export const TUNES = {
  correct: [659, 880],
  finished: [523, 659, 784, 1047],
  reward: [784, 988, 1175, 1568, 1976],
} as const;

/** A soft two-note chime for a right answer, or a short rising tune for finishing. */
export function playChime(kind: 'correct' | 'finished') {
  play(TUNES[kind].map((frequency, i) => ({ frequency, at: i * 0.12, length: 0.35, peak: 0.15 })));
}

/** A twinkly run of notes for earning a Sticker, Badge or new Rank. */
export function playReward() {
  play([
    ...TUNES.reward.map((frequency, i) => ({
      frequency,
      at: i * 0.09,
      length: 0.5,
      peak: 0.12,
      wave: 'triangle' as const,
    })),
    // A low, warm note underneath so it feels like a little fanfare, not a beep.
    { frequency: 392, at: 0, length: 0.8, peak: 0.08 },
  ]);
}

/** What a finished quiz or game earned, as far as its sound is concerned. */
export interface Earnings {
  stickers?: readonly unknown[];
  badges: readonly unknown[];
  rankUp?: unknown;
}

export const earnedSomething = ({ stickers = [], badges, rankUp }: Earnings) =>
  stickers.length > 0 || badges.length > 0 || Boolean(rankUp);

/** The sound for finishing a quiz or game: a sparkle if something was earned, else a tune. */
export function playFinished(earnings: Earnings) {
  if (earnedSomething(earnings)) playReward();
  else playChime('finished');
}

/** Taps closer together than this are not ticked again, so fast tapping never stacks up. */
export const TAP_GAP_SECONDS = 0.08;
let lastTap: { at: number; nodes: OscillatorNode[] } | null = null;

/** A quiet, soft tick for a button press. */
export function playTap() {
  const output = effectsOutput();
  if (!output) return;
  const now = output.context.currentTime;
  if (lastTap && now - lastTap.at < TAP_GAP_SECONDS) return;
  // Cut off the last tick so ticks never pile on top of each other.
  lastTap?.nodes.forEach((node) => {
    try {
      node.stop();
    } catch {
      // Already stopped.
    }
  });
  const nodes = play(
    [{ frequency: 880, glideTo: 520, at: 0, length: 0.05, peak: 0.05, wave: 'triangle' }],
    output,
  );
  lastTap = { at: now, nodes };
}

/** A sample chime for the volume control. It ignores the Sound effects setting, but not mute. */
export function playVolumeSample() {
  const { muted, volume } = audioLevels();
  if (muted || volume === 0) return;
  play(
    TUNES.correct.map((frequency, i) => ({ frequency, at: i * 0.12, length: 0.35, peak: 0.15 })),
    audioOutput(),
  );
}

const TAPPABLE =
  'button, [role="button"], [role="switch"], a[href], summary, input[type="checkbox"], input[type="radio"]';

/**
 * Plays a soft tick whenever a button, link or switch is pressed anywhere on the page. Buttons
 * marked `data-no-tap` (for example ones that play their own sound) are skipped. Also wakes the
 * shared AudioContext on the first tap, so later sounds are allowed to play.
 */
export function installTapSounds(root: Document = document): () => void {
  const onClick = (event: Event) => {
    resumeAudio();
    const target = event.target instanceof Element ? event.target : null;
    const control = target?.closest(TAPPABLE);
    if (!control || control.closest('[data-no-tap]')) return;
    if (control.matches(':disabled, [aria-disabled="true"]')) return;
    playTap();
  };
  root.addEventListener('click', onClick, true);
  return () => root.removeEventListener('click', onClick, true);
}

/** For tests: forget the last tap. */
export function resetTapForTests() {
  lastTap = null;
}
