/**
 * Draws a Design a Dinosaur creation from its saved data (C1). Used by the editor and by the
 * Journal's small previews. Unknown part or pattern ids fall back to the first of their kind.
 */
import type { CSSProperties } from 'react';
import { assetUrl } from '../../data';
import type { Creation } from '../../lib/storage/state';
import { describeCreation, getPart, patternStyle, type Part } from './parts';
import styles from './CreationArt.module.css';

type ArtData = Pick<Creation, 'head' | 'body' | 'tail' | 'colour' | 'pattern' | 'patternColour'>;

/** One part: its colour and pattern, cut to the part's silhouette, with its lines on top. */
function PartLayer({ part, data }: { part: Part; data: ArtData }) {
  const url = assetUrl(part.file);
  const mask: CSSProperties = { maskImage: `url("${url}")`, WebkitMaskImage: `url("${url}")` };
  return (
    <span className={styles.layer} data-part={part.kind} data-part-id={part.id}>
      <span className={styles.fill} style={{ ...mask, backgroundColor: data.colour }} />
      <span
        className={styles.fill}
        data-pattern={data.pattern}
        style={{ ...mask, ...patternStyle(data.pattern, data.patternColour) }}
      />
      <img className={styles.lines} src={url} alt="" draggable={false} />
    </span>
  );
}

export function CreationArt({
  creation,
  only,
  label,
  className,
}: {
  creation: ArtData & Partial<Pick<Creation, 'name'>>;
  /** Draw just one part, for the part pickers. */
  only?: Part['kind'];
  /** Accessible name. Defaults to a description of the creation. Empty hides it from readers. */
  label?: string;
  className?: string;
}) {
  const kinds: Part['kind'][] = only ? [only] : ['tail', 'body', 'head'];
  const name =
    label ??
    describeCreation({
      id: '',
      created: '',
      updated: '',
      ...creation,
      name: creation.name || 'My dinosaur',
    });
  return (
    <span
      className={`${styles.art} ${className ?? ''}`}
      {...(name ? { role: 'img', 'aria-label': name } : { 'aria-hidden': true })}
      data-testid="creation-art"
    >
      {kinds.map((kind) => (
        <PartLayer key={kind} part={getPart(kind, creation[kind])} data={creation} />
      ))}
    </span>
  );
}
