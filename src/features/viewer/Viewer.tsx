/**
 * The 3D viewer shell. It holds the Life/Fossil toggle, Reset view, keyboard controls, the
 * hotspot fact panel and the WebGL2 fallback. The three.js scene itself is lazy-loaded.
 */
import { Suspense, lazy, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Bone, Camera, Footprints, Mountain, RotateCcw, Shuffle, Tag } from 'lucide-react';
import type { Creature, Hotspot, ModelView } from '../../data/schema';
import { assetUrl, getCredit } from '../../data';
import { getHabitat } from '../../data/habitats';
import {
  chooseModelFile,
  prefersLightModels,
  prefetchWhenIdle,
  useQuality,
} from '../../lib/performance';
import { FpsReadout } from '../../components/FpsReadout';
import { ReadAloudButton } from '../../components/ReadAloudButton';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { useSavedState } from '../../lib/storage/store';
import type { SceneAnimation, SceneHabitat, SceneModel, ViewerApi } from './types';
import { hasWebGL2 } from './webgl';
import { AnimationControls } from './AnimationControls';
import { defaultClip } from './animation';
import { downloadBlob, pictureFilename } from './download';
import styles from './Viewer.module.css';

const Scene = lazy(() => import('./Scene'));

/** Lucide, decorative, at the button size (DESIGN.md, Icons). */
const ICON = { size: 20, strokeWidth: 2.25, 'aria-hidden': 'true', focusable: 'false' } as const;

/** Radians turned per arrow-key press. */
const KEY_ROTATE_STEP = Math.PI / 16;
const KEY_ZOOM_STEP = 0.85;

/** "Model by …" for the model on screen, from credits.json (§10.2 rule 5). */
export function ModelCredit({
  creditId,
  kind,
}: {
  creditId: string;
  kind: 'Model' | 'Picture' | 'Photo';
}) {
  const credit = getCredit(creditId);
  if (!credit) return null;
  return (
    <p className={styles.credit} data-testid="model-credit">
      {kind} by {credit.author}
    </p>
  );
}

export function ViewerFallback({ creature }: { creature: Creature }) {
  return (
    <figure className={styles.fallback} data-testid="viewer-fallback">
      <img src={assetUrl(creature.image.file)} alt={creature.image.alt} />
      <figcaption>
        <strong>Your browser can't show 3D models right now</strong>, so here is a picture of{' '}
        {creature.nickname ?? creature.name} instead. Try a different browser or device to spin it
        round in 3D.
      </figcaption>
      <ModelCredit creditId={creature.image.credit} kind="Picture" />
    </figure>
  );
}

function ViewToggle({
  view,
  onChange,
  hasFossil,
}: {
  view: ModelView;
  onChange: (view: ModelView) => void;
  hasFossil: boolean;
}) {
  if (!hasFossil) {
    return (
      <p className={styles.noFossil} role="note">
        <Bone {...ICON} />
        <span>No fossil view yet. We're still digging for one!</span>
      </p>
    );
  }
  return (
    <div className={styles.toggle} role="group" aria-label="Choose a view">
      {(
        [
          ['life', Footprints, 'Life'],
          ['fossil', Bone, 'Fossil'],
        ] as const
      ).map(([option, Icon, label]) => (
        <button
          key={option}
          type="button"
          className={view === option ? styles.toggleOn : styles.toggleOff}
          aria-pressed={view === option}
          onClick={() => onChange(option)}
        >
          <Icon {...ICON} />
          {label}
        </button>
      ))}
    </div>
  );
}

export function Viewer({ creature }: { creature: Creature }) {
  const [webgl2] = useState(hasWebGL2);
  const [view, setView] = useState<ModelView>('life');
  const [blend, setBlend] = useState<number | null>(null);
  const [selected, setSelected] = useState<Hotspot | null>(null);
  const apiRef = useRef<ViewerApi | null>(null);
  const autoRotateSetting = useSavedState((state) => state.settings.autoRotate);
  const showLabels = useSavedState((state) => state.settings.showLabels);
  const habitatOn = useSavedState((state) => state.settings.habitat);
  const updateSettings = useSavedState((state) => state.updateSettings);
  const habitat = getHabitat(creature.habitat);
  const reducedMotion = useReducedMotion();
  const helpId = useId();
  const displayName = creature.nickname ?? creature.name;
  const { life, fossil } = creature.models;
  const canBlend = Boolean(fossil && creature.models.aligned);
  const [lightDevice] = useState(prefersLightModels);
  const lowQuality = useQuality((state) => state.low);
  const setLowQuality = useQuality((state) => state.setLow);
  // A lighter LOD file on mobile or slow devices, or once quality has dropped (§10.4).
  const light = lightDevice || lowQuality;
  const lifeUrl = assetUrl(chooseModelFile(life, light));
  const fossilUrl = fossil ? assetUrl(chooseModelFile(fossil, light)) : null;
  const [loaded, setLoaded] = useState(false);
  const onModelLoaded = useCallback(() => setLoaded(true), []);
  const onLowFrameRate = useCallback(() => setLowQuality(true), [setLowQuality]);
  const [picture, setPicture] = useState<'saving' | 'saved' | 'failed' | null>(null);

  // Animation playback (V11). `play` is null until the child presses Play or Pause. Until then an
  // idle clip plays by itself, unless motion is reduced (§11.3): then nothing moves until the
  // child presses Play, which is a deliberate choice and is respected.
  const [clips, setClips] = useState<string[]>([]);
  const [chosenClip, setChosenClip] = useState<string | null>(null);
  const [play, setPlay] = useState<boolean | null>(null);
  // Called when a model appears on its own (a new model, or after blending): start afresh.
  const onAnimations = useCallback(
    (names: string[]) => {
      setClips(names);
      setChosenClip(null);
      setPlay(null);
    },
    [setClips, setChosenClip, setPlay],
  );
  const clip = chosenClip ?? defaultClip(clips);
  const autoplay = !reducedMotion && clip !== null && /idle/i.test(clip);
  const playing = clip !== null && (play ?? autoplay);
  const animation = useMemo<SceneAnimation>(() => ({ clip, playing }), [clip, playing]);

  // Only the active model is downloaded first; the other loads when the child switches to it
  // (V8), or quietly once the browser is idle after the first model has loaded (§10.4).
  const models = useMemo<SceneModel[]>(() => {
    if (blend !== null && fossilUrl) {
      return [
        { view: 'life', url: lifeUrl, opacity: 1 - blend },
        { view: 'fossil', url: fossilUrl, opacity: blend },
      ];
    }
    const url = view === 'fossil' && fossilUrl ? fossilUrl : lifeUrl;
    return [{ view, url, opacity: 1 }];
  }, [blend, view, lifeUrl, fossilUrl]);

  const nextLikely = view === 'life' ? fossilUrl : lifeUrl;
  useEffect(() => {
    if (!loaded || !nextLikely) return;
    return prefetchWhenIdle(nextLikely);
  }, [loaded, nextLikely]);

  const visibleView: ModelView = blend !== null ? (blend >= 0.5 ? 'fossil' : 'life') : view;
  const hotspots = useMemo(
    () => creature.hotspots.filter((hotspot) => !hotspot.view || hotspot.view === visibleView),
    [creature.hotspots, visibleView],
  );
  const selectedHotspot = selected && hotspots.some((h) => h.id === selected.id) ? selected : null;
  const shownHotspots = useMemo(() => (showLabels ? hotspots : []), [showLabels, hotspots]);

  // The habitat photo: the lighter 2K panorama on phones and slow devices (§10.4).
  const habitatUrl = habitat ? assetUrl(light ? habitat.lightFile : habitat.file) : null;
  const sceneHabitat = useMemo<SceneHabitat | null>(
    () =>
      habitat && habitatOn && habitatUrl
        ? {
            id: habitat.id,
            url: habitatUrl,
            cameraHeight: habitat.cameraHeight,
            rotation: habitat.rotation,
          }
        : null,
    [habitat, habitatOn, habitatUrl],
  );

  if (!webgl2) return <ViewerFallback creature={creature} />;

  const savePicture = async () => {
    const api = apiRef.current;
    if (!api) return;
    setPicture('saving');
    try {
      const blob = await api.capture();
      if (!blob) throw new Error('No picture');
      downloadBlob(blob, pictureFilename(creature.id, visibleView));
      setPicture('saved');
    } catch {
      setPicture('failed');
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    const api = apiRef.current;
    if (!api) return;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => api.rotate(-KEY_ROTATE_STEP, 0),
      ArrowRight: () => api.rotate(KEY_ROTATE_STEP, 0),
      ArrowUp: () => api.rotate(0, -KEY_ROTATE_STEP),
      ArrowDown: () => api.rotate(0, KEY_ROTATE_STEP),
      '+': () => api.zoom(KEY_ZOOM_STEP),
      '=': () => api.zoom(KEY_ZOOM_STEP),
      '-': () => api.zoom(1 / KEY_ZOOM_STEP),
      _: () => api.zoom(1 / KEY_ZOOM_STEP),
    };
    const action = actions[event.key];
    if (action) {
      event.preventDefault();
      action();
    }
  };

  return (
    <section className={styles.viewer} aria-label={`3D viewer: ${displayName}`}>
      <div className={styles.toolbar}>
        <ViewToggle
          view={view}
          hasFossil={Boolean(fossil)}
          onChange={(next) => {
            setView(next);
            setBlend(null);
          }}
        />
        <div className={styles.tools}>
          {canBlend && (
            <button
              type="button"
              className="secondary"
              aria-pressed={blend !== null}
              onClick={() => setBlend(blend === null ? (view === 'fossil' ? 1 : 0) : null)}
            >
              <Shuffle {...ICON} />
              <span className={styles.toolLabel}>Blend</span>
            </button>
          )}
          {creature.hotspots.length > 0 && (
            <button
              type="button"
              className="secondary"
              aria-pressed={showLabels}
              onClick={() => updateSettings({ showLabels: !showLabels })}
            >
              <Tag {...ICON} />
              <span className={styles.toolLabel}>Labels</span>
            </button>
          )}
          {habitat && (
            <button
              type="button"
              className="secondary"
              aria-pressed={habitatOn}
              onClick={() => updateSettings({ habitat: !habitatOn })}
            >
              <Mountain {...ICON} />
              <span className={styles.toolLabel}>Habitat</span>
            </button>
          )}
          <button type="button" className="secondary" onClick={() => apiRef.current?.reset()}>
            <RotateCcw {...ICON} />
            <span className={styles.toolLabel}>Reset view</span>
          </button>
          <button
            type="button"
            className="secondary"
            disabled={!loaded || picture === 'saving'}
            onClick={savePicture}
          >
            <Camera {...ICON} />
            <span className={styles.toolLabel}>Save a picture</span>
          </button>
        </div>
      </div>
      <p
        className={picture && picture !== 'saving' ? styles.pictureStatus : 'visually-hidden'}
        role="status"
      >
        {picture === 'saved' && 'Picture saved! Look in your downloads.'}
        {picture === 'failed' && "Sorry, the picture didn't work. Please try again."}
      </p>

      {blend === null && (
        <AnimationControls
          clips={clips}
          clip={clip}
          playing={playing}
          onChooseClip={(next) => {
            setChosenClip(next);
            // Keep moving if it was already moving; the new clip carries on from the start.
            if (playing) setPlay(true);
          }}
          onTogglePlay={() => setPlay(!playing)}
        />
      )}

      {blend !== null && (
        <label className={styles.blend}>
          <span>Life</span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(blend * 100)}
            aria-label="Blend between Life and Fossil"
            aria-valuetext={`${Math.round(blend * 100)}% fossil`}
            onChange={(event) => setBlend(Number(event.target.value) / 100)}
          />
          <span>Fossil</span>
        </label>
      )}

      <div
        className={styles.stage}
        tabIndex={0}
        role="application"
        aria-roledescription="3D viewer"
        aria-label={`${displayName} in 3D`}
        aria-describedby={helpId}
        data-testid="viewer-stage"
        onKeyDown={onKeyDown}
        onPointerDown={() => apiRef.current?.interact()}
        onWheel={() => apiRef.current?.interact()}
      >
        <FpsReadout />
        <Suspense
          fallback={
            <div className={styles.progress} role="status">
              Getting the 3D viewer ready…
            </div>
          }
        >
          <Scene
            name={displayName}
            models={models}
            hotspots={shownHotspots}
            selectedHotspot={selectedHotspot?.id ?? null}
            onSelectHotspot={setSelected}
            autoRotate={autoRotateSetting && !reducedMotion}
            apiRef={apiRef}
            lowQuality={lowQuality}
            onLowFrameRate={onLowFrameRate}
            onModelLoaded={onModelLoaded}
            animation={animation}
            onAnimations={onAnimations}
            habitat={sceneHabitat}
          />
        </Suspense>
      </div>
      <div className={styles.caption}>
        <ModelCredit
          creditId={visibleView === 'fossil' && fossil ? fossil.credit : life.credit}
          kind="Model"
        />
        {habitat && habitatOn && (
          <div className={styles.habitat} data-testid="habitat-caption">
            <p>
              <strong>Habitat: {habitat.name}.</strong> {habitat.description} This is a photo of a
              real place today, so its plants are not quite the ones {displayName} saw.
            </p>
            <ModelCredit creditId={habitat.credit} kind="Photo" />
          </div>
        )}
        <p id={helpId} className={styles.help}>
          Drag to spin, right-drag or two fingers to slide, scroll or pinch to zoom. With the
          keyboard, use the arrow keys to turn and + or − to zoom.
        </p>
      </div>

      {selectedHotspot && (
        <aside
          className={`panel ${styles.fact}`}
          aria-live="polite"
          aria-labelledby={`${helpId}-fact`}
        >
          <h3 id={`${helpId}-fact`}>{selectedHotspot.label}</h3>
          <p>{selectedHotspot.fact}</p>
          <div className="actions">
            <ReadAloudButton text={`${selectedHotspot.label}. ${selectedHotspot.fact}`} />
            <button type="button" className="secondary" onClick={() => setSelected(null)}>
              Close
            </button>
          </div>
        </aside>
      )}
    </section>
  );
}
