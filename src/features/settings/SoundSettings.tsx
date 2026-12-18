import { useId } from 'react';
import { Music } from 'lucide-react';
import { playVolumeSample } from '../../lib/sounds';
import { useSavedState } from '../../lib/storage/store';
import { Toggle } from './Toggle';
import styles from './SettingsPage.module.css';
import own from './SoundSettings.module.css';

/** The global volume (A4), remembered in saved state. It applies to read-aloud too. */
function VolumeSetting() {
  const id = useId();
  const volume = useSavedState((state) => state.settings.volume);
  const muted = useSavedState((state) => state.settings.muted);
  const updateSettings = useSavedState((state) => state.updateSettings);
  const percent = Math.round(volume * 100);
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        Volume
        <span id={`${id}-hint`} className={styles.hint}>
          {muted
            ? 'Mute is on, so nothing plays. Press Mute at the top of the page to hear sounds again.'
            : 'How loud every sound is, including read-aloud. Mute at the top of the page turns all sound off.'}
        </span>
      </label>
      <div className={styles.inline}>
        <input
          id={id}
          type="range"
          min={0}
          max={100}
          step={5}
          value={percent}
          aria-describedby={`${id}-hint`}
          aria-valuetext={`${percent}%`}
          className={own.range}
          onChange={(event) =>
            updateSettings({ volume: Math.min(1, Math.max(0, Number(event.target.value) / 100)) })
          }
        />
        {/* The slider announces its own value, so this copy is for eyes only. */}
        <span aria-hidden="true" className={own.value}>
          {percent}%
        </span>
        <button type="button" className="secondary" data-no-tap onClick={playVolumeSample}>
          <Music aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} />
          Try it
        </button>
      </div>
    </div>
  );
}

/** Sound settings (A2–A4): volume, sound effects and world-map ambience (#93, #94, #96). */
export function SoundSettings() {
  return (
    <fieldset className={styles.group}>
      <legend>Sound</legend>
      <VolumeSetting />
      <Toggle
        setting="sound"
        label="Sound effects"
        hint="Gentle taps and chimes. Read-aloud still works when this is off."
      />
      <Toggle
        setting="ambient"
        label="World map ambience"
        hint="Soft jungle, coast and wind loops while exploring a region on the home map. Off to start with."
      />
    </fieldset>
  );
}
