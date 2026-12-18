import { useEffect, useId } from 'react';
import { LoaderCircle, Snail, Square, Volume2, VolumeX } from 'lucide-react';
import {
  SPEECH_RATES,
  speak,
  stopSpeaking,
  stopSpeakingKey,
  useCanSpeak,
  useSpeaking,
  useSpeechState,
} from '../lib/speech';
import { useSavedState } from '../lib/storage/store';
import styles from './ReadAloudButton.module.css';

interface Props {
  text: string;
  /** Visible label. Ignored when `compact`, which shows only the speaker icon. */
  label?: string;
  /** Accessible name for a compact button, for example "Read this fact aloud". */
  ariaLabel?: string;
  compact?: boolean;
  className?: string;
}

/** Lucide, decorative, at the button size (DESIGN.md, Icons). */
const ICON = { size: 20, strokeWidth: 2.25, 'aria-hidden': 'true', focusable: 'false' } as const;

/**
 * Reads text aloud in the chosen voice, on the device (ADR 0007). Pressing it again stops. The
 * first time a voice is used it shows how much of it has downloaded. When the device has no way
 * to speak the button is disabled with a friendly explanation, and nothing is spoken.
 */
export function ReadAloudButton({
  text,
  label = 'Read aloud',
  ariaLabel,
  compact = false,
  className,
}: Props) {
  const voice = useSavedState((state) => state.settings.voice);
  const speechRate = useSavedState((state) => state.settings.speechRate);
  // Mute silences read-aloud too (A4), so the button is switched off while it is on.
  const muted = useSavedState((state) => state.settings.muted);
  const available = useCanSpeak();
  const key = useId();
  const speaking = useSpeaking(key);
  const speech = useSpeechState();
  const loading = speaking && speech.status === 'loading';
  const progress =
    loading && speech.progress !== undefined ? Math.round(speech.progress * 100) : null;

  // Stop if this text is still being read when the button leaves the screen.
  useEffect(() => () => stopSpeakingKey(key), [key]);

  const name = speaking ? 'Stop reading' : (ariaLabel ?? label);
  return (
    <button
      type="button"
      className={`${className ?? 'secondary'} ${styles.button} ${compact ? styles.compact : ''}`}
      aria-label={compact || speaking ? name : undefined}
      aria-pressed={speaking}
      disabled={!available || muted}
      title={
        !available
          ? 'Read-aloud cannot speak on this device: it cannot run the read-aloud voices and has no voice built in.'
          : muted
            ? 'Mute is on. Press Mute at the top of the page to hear read-aloud.'
            : undefined
      }
      data-read-aloud
      onClick={() => {
        if (speaking) stopSpeaking();
        else speak(text, { voice, rate: speechRate, key });
      }}
      data-loading={loading || undefined}
    >
      {loading ? (
        <LoaderCircle {...ICON} className={styles.spin} />
      ) : speaking ? (
        <Square {...ICON} />
      ) : (
        <Volume2 {...ICON} />
      )}
      {!compact && (
        <span>
          {loading
            ? progress !== null
              ? `Getting the voice ready… ${progress}%`
              : 'Getting the voice ready…'
            : speaking
              ? 'Stop'
              : label}
        </span>
      )}
    </button>
  );
}

/** A one-off note shown once per page when the device has no way to read aloud. */
export function NoVoiceNote() {
  if (useCanSpeak()) return null;
  return (
    <p className={styles.note} role="note">
      <VolumeX {...ICON} className={styles.noteIcon} />
      <span>
        Read-aloud is switched off because this device has no voice built in. Dinoverse never sends
        words to the internet to be spoken.
      </span>
    </p>
  );
}

/** Slow / Normal read-aloud speed, remembered in saved state (F2). */
export function SpeechSpeedToggle() {
  const rate = useSavedState((state) => state.settings.speechRate);
  const updateSettings = useSavedState((state) => state.updateSettings);
  if (!useCanSpeak()) return null;
  return (
    <div className={styles.speed} role="group" aria-label="Reading speed">
      <span className={styles.speedLabel} aria-hidden="true">
        <Snail {...ICON} />
        Speed
      </span>
      {SPEECH_RATES.map((option) => (
        <button
          key={option.label}
          type="button"
          className={rate === option.value ? '' : 'secondary'}
          aria-pressed={rate === option.value}
          onClick={() => updateSettings({ speechRate: option.value })}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
