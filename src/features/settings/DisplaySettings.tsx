import { useId } from 'react';
import {
  useHighContrast,
  useReducedMotion,
  useSystemHighContrast,
  useSystemReducedMotion,
} from '../../hooks/useReducedMotion';
import { useSavedState } from '../../lib/storage/store';
import { Toggle } from './Toggle';
import styles from './SettingsPage.module.css';

/**
 * A switch for a setting that follows the device until a grown-up changes it (P2). It shows the
 * value in use, and a "Use the device setting" button once it has been changed.
 */
function DeviceToggle({
  setting,
  label,
  hint,
  value,
  system,
}: {
  setting: 'highContrast' | 'reducedMotion';
  label: string;
  hint: string;
  value: boolean;
  system: boolean;
}) {
  const id = useId();
  const chosen = useSavedState((state) => state.settings[setting]);
  const updateSettings = useSavedState((state) => state.updateSettings);
  return (
    <div className={styles.row}>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={styles.switch}
        checked={value}
        aria-describedby={`${id}-hint`}
        onChange={(event) => updateSettings({ [setting]: event.target.checked })}
      />
      <label htmlFor={id} className={styles.label}>
        {label}
        <span id={`${id}-hint`} className={styles.hint}>
          {hint}{' '}
          {chosen === null
            ? `Following this device (${system ? 'on' : 'off'}).`
            : 'Chosen here, not by the device.'}
        </span>
      </label>
      {chosen !== null && (
        <button
          type="button"
          className="secondary"
          onClick={() => updateSettings({ [setting]: null })}
        >
          Use the device setting
        </button>
      )}
    </div>
  );
}

/** How Dinoverse looks and moves (P2, §11.2, §11.3). */
export function DisplaySettings() {
  const highContrast = useHighContrast();
  const reducedMotion = useReducedMotion();
  const systemContrast = useSystemHighContrast();
  const systemMotion = useSystemReducedMotion();
  return (
    <fieldset className={styles.group}>
      <legend>Seeing and moving</legend>
      <Toggle
        setting="autoRotate"
        label="Spin Creatures slowly"
        hint="The 3D viewer turns the Creature like a turntable until you touch it."
      />
      <DeviceToggle
        setting="highContrast"
        label="High contrast"
        hint="Stronger colours that are easier to see."
        value={highContrast}
        system={systemContrast}
      />
      <DeviceToggle
        setting="reducedMotion"
        label="Less movement"
        hint="Turns off animations and automatic spinning."
        value={reducedMotion}
        system={systemMotion}
      />
      <Toggle
        setting="dyslexiaFont"
        label="Dyslexia-friendly letters"
        hint="Uses the OpenDyslexic font everywhere, with heavier letter bottoms that are harder to flip or mix up."
      />
    </fieldset>
  );
}
