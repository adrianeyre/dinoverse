import { useId } from 'react';
import { useSavedState } from '../../lib/storage/store';
import type { Settings } from '../../lib/storage/state';
import styles from './SettingsPage.module.css';

type BooleanSetting = {
  [K in keyof Settings]: Settings[K] extends boolean ? K : never;
}[keyof Settings];

/** An on/off switch for one boolean setting. */
export function Toggle({
  setting,
  label,
  hint,
}: {
  setting: BooleanSetting;
  label: string;
  hint: string;
}) {
  const id = useId();
  const value = useSavedState((state) => state.settings[setting]);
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
          {hint}
        </span>
      </label>
    </div>
  );
}
