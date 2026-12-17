/**
 * Small previews of saved creations and paintings, shown in the Palaeontologist Journal (R3, C3).
 * Both work without WebGL.
 */
import { assetUrl, getCreature } from '../../data';
import type { Creation, Painting } from '../../lib/storage/state';
import { CreationArt } from './CreationArt';
import { colourName } from './palette';
import { knownColours } from './paint/regions';
import styles from './previews.module.css';

export function CreationPreview({ creation }: { creation: Creation }) {
  return (
    <span className={styles.creation}>
      <CreationArt creation={creation} />
    </span>
  );
}

/** The Creature's picture with a strip of the colours chosen for each part. */
export function PaintingPreview({ painting }: { painting: Painting }) {
  const creature = getCreature(painting.creatureId);
  const name = creature ? (creature.nickname ?? creature.name) : 'A Creature';
  const parts = creature?.paint
    ? Object.entries(knownColours(creature.paint, painting.colours)).map(([id, hex]) => ({
        label: creature.paint!.parts.find((part) => part.id === id)!.label,
        hex,
      }))
    : Object.entries(painting.colours).map(([id, hex]) => ({ label: id, hex }));
  const summary =
    parts.length > 0
      ? parts.map(({ label, hex }) => `${label} ${colourName(hex)}`).join(', ')
      : 'not coloured yet';
  const picture = creature ? (creature.thumbnail ?? creature.image.file) : null;
  return (
    <span
      className={styles.painting}
      role="img"
      aria-label={`${name} coloured in: ${summary}.`}
      data-testid="painting-preview"
    >
      {picture && <img className={styles.picture} src={assetUrl(picture)} alt="" />}
      <span className={styles.strip} aria-hidden="true">
        {parts.length > 0 ? (
          parts.map(({ label, hex }) => (
            <span key={label} className={styles.chip} title={`${label}: ${colourName(hex)}`}>
              <span className={styles.chipColour} style={{ background: hex }} />
              <span className={styles.chipLabel}>{label}</span>
            </span>
          ))
        ) : (
          <span className={styles.chipLabel}>Not coloured yet</span>
        )}
      </span>
    </span>
  );
}
