import { Volume2, VolumeX } from 'lucide-react';
import { useSavedState } from '../lib/storage/store';
import styles from './MuteButton.module.css';

/**
 * The global mute button in the header (A4, #93). Always visible. Pressed means every sound is
 * off: taps, chimes, Creature calls, ambient sound and read-aloud. Remembered across visits.
 */
export function MuteButton() {
  const muted = useSavedState((state) => state.settings.muted);
  const updateSettings = useSavedState((state) => state.updateSettings);
  return (
    <button
      type="button"
      className={`secondary ${styles.mute}`}
      aria-pressed={muted}
      title={muted ? 'All sound is off. Press to turn it back on.' : 'Turn all sound off'}
      data-no-tap
      onClick={() => updateSettings({ muted: !muted })}
    >
      {muted ? (
        <VolumeX aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
      ) : (
        <Volume2 aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
      )}
      <span className={styles.label}>Mute</span>
    </button>
  );
}
