import { Footprints, RotateCcw, RotateCw, Tag } from 'lucide-react';
/**
 * Skeleton explorer (/skeleton): a museum-quality Fossil model with every labelled bone named,
 * like an anatomy board in a natural history museum. Labels sit in columns down each side with
 * leader lines to their bones; on narrow screens they become numbered dots with the list below.
 * Choosing a bone (on the picture or in the list) shows a short fact about it.
 */
import { Suspense, lazy, useId, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import type { Bone } from '../../data/schema';
import { assetUrl } from '../../data';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { prefersLightModels, useQuality } from '../../lib/performance';
import { hasWebGL2 } from '../viewer/webgl';
import { ModelCredit } from '../viewer/Viewer';
import type { SkeletonApi } from './SkeletonScene';
import { skeletonCreatures, skeletonModelFile } from './skeleton-data';
import styles from './Skeleton.module.css';

const SkeletonScene = lazy(() => import('./SkeletonScene'));

const ICON = { 'aria-hidden': true, focusable: false, size: 20, strokeWidth: 2.25 } as const;

function BoneLabelText({ bone }: { bone: Bone }) {
  return (
    <>
      <span className={styles.boneName}>{bone.name}</span>
      {bone.common && <span className={styles.boneCommon}>{bone.common}</span>}
    </>
  );
}

export function SkeletonPage() {
  const { id } = useParams();
  const available = useMemo(() => skeletonCreatures(), []);
  const creature = available.find((item) => item.id === id) ?? available[0];
  const [webgl2] = useState(hasWebGL2);
  const [lightDevice] = useState(prefersLightModels);
  const lowQuality = useQuality((state) => state.low);
  const reducedMotion = useReducedMotion();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showLabels, setShowLabels] = useState(true);
  const [spin, setSpin] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<SkeletonApi | null>(null);
  const factId = useId();

  if (!creature?.models.fossil) {
    return (
      <section className={styles.page}>
        <h1>Skeleton explorer</h1>
        <p>No skeletons are ready to explore yet. We're still digging!</p>
      </section>
    );
  }

  const fossil = creature.models.fossil;
  const bones = creature.bones ?? [];
  const displayName = creature.nickname ?? creature.name;
  const light = lightDevice || lowQuality;
  const url = assetUrl(skeletonModelFile(fossil, light));
  const selected = bones.find((bone) => bone.id === selectedId) ?? null;
  const choose = (bone: Bone) => setSelectedId(bone.id === selectedId ? null : bone.id);

  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <h1>Skeleton explorer</h1>
        <p className={styles.intro}>
          Every bone has a name. Spin the {displayName} skeleton round, zoom in close, and pick a
          bone to find out what it did. The big name is the one scientists use; the small one is the
          everyday name.
        </p>
        {available.length > 1 && (
          <nav aria-label="Choose a skeleton" className={styles.chooser}>
            {available.map((item) => (
              <Link
                key={item.id}
                to={`/skeleton/${item.id}`}
                className={`button ${item.id === creature.id ? '' : 'secondary'}`}
                aria-current={item.id === creature.id ? 'page' : undefined}
                onClick={() => {
                  setSelectedId(null);
                  setLoaded(false);
                }}
              >
                {item.nickname ?? item.name}
              </Link>
            ))}
          </nav>
        )}
      </header>

      {webgl2 ? (
        <>
          <div className={styles.toolbar}>
            <button
              type="button"
              className="secondary"
              aria-pressed={showLabels}
              onClick={() => setShowLabels(!showLabels)}
            >
              <Tag {...ICON} />
              <span className={styles.toolLabel}>Bone names</span>
            </button>
            {!reducedMotion && (
              <button
                type="button"
                className="secondary"
                aria-pressed={spin}
                onClick={() => setSpin(!spin)}
              >
                <RotateCw {...ICON} />
                <span className={styles.toolLabel}>Spin</span>
              </button>
            )}
            <button type="button" className="secondary" onClick={() => apiRef.current?.reset()}>
              <RotateCcw {...ICON} />
              <span className={styles.toolLabel}>Reset view</span>
            </button>
            <Link to={`/creatures/${creature.id}`} className="button secondary">
              <Footprints {...ICON} /> See it alive
            </Link>
          </div>

          <div
            className={styles.stage}
            data-testid="skeleton-stage"
            data-loaded={loaded}
            aria-describedby={`${factId}-help`}
          >
            <Suspense
              fallback={
                <div className={styles.progress} role="status">
                  Getting the skeleton ready…
                </div>
              }
            >
              <SkeletonScene
                key={creature.id}
                name={displayName}
                url={url}
                bones={bones}
                selected={selectedId}
                showLabels={showLabels}
                autoRotate={spin && !reducedMotion}
                lowQuality={light}
                overlayRef={overlayRef}
                apiRef={apiRef}
                onLoaded={() => setLoaded(true)}
              />
            </Suspense>
            <div ref={overlayRef} className={styles.overlay} data-labels={showLabels}>
              <svg className={styles.lines} aria-hidden="true">
                {bones.map((bone, index) => (
                  <g key={bone.id} data-bone={bone.id} style={{ display: 'none' }}>
                    <polyline fill="none" />
                    <circle r="5" />
                    <text dominantBaseline="central" textAnchor="middle">
                      {index + 1}
                    </text>
                  </g>
                ))}
              </svg>
              {bones.map((bone) => (
                <button
                  key={bone.id}
                  type="button"
                  tabIndex={-1}
                  aria-hidden="true"
                  className={styles.label}
                  data-bone-label={bone.id}
                  style={{ display: 'none' }}
                  onClick={() => choose(bone)}
                >
                  <BoneLabelText bone={bone} />
                </button>
              ))}
            </div>
          </div>
          <p id={`${factId}-help`} className={styles.help}>
            Drag to spin, right-drag or two fingers to slide, scroll or pinch to zoom. Every bone is
            also in the list below.
          </p>
          <ModelCredit creditId={fossil.credit} kind="Model" />
        </>
      ) : (
        <p className={styles.noWebgl} role="note">
          Your browser can't show 3D models right now, but here are the names of the bones in the{' '}
          {displayName} skeleton.
        </p>
      )}

      {selected && (
        <aside className={styles.fact} aria-live="polite" aria-labelledby={factId}>
          <h2 id={factId}>
            {selected.name}
            {selected.common && <span className={styles.factCommon}> ({selected.common})</span>}
          </h2>
          <p>{selected.fact}</p>
          <div className={styles.factActions}>
            <ReadAloudButton
              text={`${selected.name}${selected.common ? `, the ${selected.common.toLowerCase()}` : ''}. ${selected.fact}`}
            />
            <button type="button" className="secondary" onClick={() => setSelectedId(null)}>
              Close
            </button>
          </div>
        </aside>
      )}

      <section aria-labelledby={`${factId}-list`}>
        <h2 id={`${factId}-list`}>
          The bones of {displayName} ({bones.length})
        </h2>
        <ol className={styles.boneList}>
          {bones.map((bone, index) => (
            <li key={bone.id}>
              <button
                type="button"
                className={styles.boneButton}
                aria-pressed={bone.id === selectedId}
                onClick={() => choose(bone)}
              >
                {/* The same number as the bone's dot on a narrow stage; the list itself is ordered. */}
                <span className={styles.boneNumber} aria-hidden="true">
                  {index + 1}
                </span>
                <span className={styles.boneText}>
                  <BoneLabelText bone={bone} />
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
