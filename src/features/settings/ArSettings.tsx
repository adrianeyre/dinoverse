import { useSavedState } from '../../lib/storage/store';
import { ArIntroCard } from '../ar/ArIntroCard';
import styles from './SettingsPage.module.css';

/**
 * AR settings (AR10, AR15; #88). A grown-up can go through the safe-play and hint cards again,
 * with read-aloud, and have them shown again before the next AR launch.
 */
export function ArSettings() {
  const seen = useSavedState((state) => state.settings.arIntroSeen);
  const updateSettings = useSavedState((state) => state.updateSettings);
  return (
    <fieldset className={styles.group}>
      <legend>See it in your room (AR)</legend>
      <p className={styles.hint}>
        Before the first AR launch, Dinoverse shows these two cards and reads them aloud. You can go
        through them together here.
      </p>
      <ArIntroCard step="safety" headingLevel={2} />
      <ArIntroCard step="hint" headingLevel={2} />
      <p aria-live="polite">
        {seen
          ? 'The cards have been shown on this device.'
          : 'The cards will be shown before the next AR launch.'}
      </p>
      {seen && (
        <div>
          <button
            type="button"
            className="secondary"
            onClick={() => updateSettings({ arIntroSeen: false })}
          >
            Show the cards again before the next AR launch
          </button>
        </div>
      )}
      <p className={styles.hint}>
        The camera is used only by the device’s own AR viewer. Dinoverse never sees, keeps or sends
        camera pictures or photos.
      </p>
    </fieldset>
  );
}
