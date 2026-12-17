import { Suspense, lazy, useCallback, useState } from 'react';
import { FpsReadout } from '../../components/FpsReadout';
import { useQuality } from '../../lib/performance';
import type { SceneHabitat } from '../viewer/types';
import { hasWebGL2 } from '../viewer/webgl';
import { layoutRow, type SizeItem } from './references';
import styles from './Size.module.css';

const SizeScene = lazy(() => import('./SizeScene'));

/** A flat, to-scale side view used when WebGL2 is unavailable. */
export function FlatComparison({ items, description }: { items: SizeItem[]; description: string }) {
  const { placed, width, height } = layoutRow(items);
  const pad = Math.max(width, height) * 0.05;
  return (
    <svg
      className={styles.flat}
      viewBox={`${-width / 2 - pad} ${-height - pad * 3} ${width + pad * 2} ${height + pad * 4}`}
      role="img"
      aria-label={description}
    >
      <line
        x1={-width / 2 - pad}
        x2={width / 2 + pad}
        y1={0}
        y2={0}
        stroke="currentColor"
        strokeWidth={pad / 4}
      />
      {placed.map((p) => (
        <g key={p.item.id}>
          <rect
            x={p.x - p.width / 2}
            y={-p.height}
            width={p.width}
            height={p.height}
            rx={Math.min(p.width, p.height) * 0.1}
            className={p.item.kind === 'creature' ? styles.flatCreature : styles.flatReference}
          />
          <text x={p.x} y={-p.height - pad / 2} textAnchor="middle" fontSize={pad * 1.6}>
            {p.item.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** The size picture: a lazy 3D scene, or a flat drawing without WebGL2. */
export function SizeStage({
  items,
  description,
  habitat = null,
}: {
  items: SizeItem[];
  description: string;
  /** A habitat photo to stand the row in (3D only). */
  habitat?: SceneHabitat | null;
}) {
  const [webgl2] = useState(hasWebGL2);
  const lowQuality = useQuality((state) => state.low);
  const setLow = useQuality((state) => state.setLow);
  const onLowFrameRate = useCallback(() => setLow(true), [setLow]);
  if (!webgl2) return <FlatComparison items={items} description={description} />;
  return (
    <div className={styles.stage} data-testid="size-stage">
      <FpsReadout />
      <Suspense
        fallback={
          <div className={styles.loading} role="status">
            Getting the size view ready…
          </div>
        }
      >
        <SizeScene
          items={items}
          description={description}
          lowQuality={lowQuality}
          onLowFrameRate={onLowFrameRate}
          habitat={habitat}
        />
      </Suspense>
    </div>
  );
}
