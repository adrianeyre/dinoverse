import { PALETTE } from './palette';
import styles from './Choices.module.css';

/** A row of named colour buttons (never colour alone). */
export function ColourChoices({
  legend,
  value,
  onChange,
}: {
  legend: string;
  value: string;
  onChange: (hex: string) => void;
}) {
  return (
    <fieldset className={styles.group}>
      <legend>{legend}</legend>
      <div className={styles.options}>
        {PALETTE.map((colour) => (
          <button
            key={colour.id}
            type="button"
            className={`secondary ${styles.colour}`}
            aria-pressed={value === colour.hex}
            onClick={() => onChange(colour.hex)}
          >
            <span className={styles.swatch} style={{ background: colour.hex }} aria-hidden="true" />
            {colour.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
