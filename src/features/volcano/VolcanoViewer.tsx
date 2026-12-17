/**
 * The 3D stage for Volcano Maker (V-M2, V-M5, V-M10): the lazy-loaded scene with keyboard,
 * mouse and touch orbit, pan and zoom like the Creature viewer, Reset view and Save a picture.
 */
import { Camera, RotateCcw } from 'lucide-react';
import { Suspense, lazy, useId, useRef, useState } from 'react';
import { FpsReadout } from '../../components/FpsReadout';
import type { VolcanoParams } from '../../data/volcano-params';
import { downloadBlob, volcanoPictureFilename } from '../viewer/download';
import type { ViewerApi } from '../viewer/types';
import viewer from '../viewer/Viewer.module.css';
import styles from './VolcanoMaker.module.css';

const VolcanoScene = lazy(() => import('./scene/VolcanoScene'));

const KEY_ROTATE_STEP = Math.PI / 16;
const KEY_ZOOM_STEP = 0.85;

export function VolcanoViewer({
  params,
  name,
  erupting,
  paused,
  reducedMotion,
  lowQuality,
  onLowFrameRate,
  onBurst,
  toolbar,
}: {
  params: VolcanoParams;
  name: string;
  erupting: boolean;
  paused: boolean;
  reducedMotion: boolean;
  lowQuality: boolean;
  onLowFrameRate: () => void;
  onBurst: () => void;
  /** Erupt!, Pause and Surprise me, shown first in the toolbar. */
  toolbar: React.ReactNode;
}) {
  const apiRef = useRef<ViewerApi | null>(null);
  const helpId = useId();
  const [ready, setReady] = useState(false);
  const [picture, setPicture] = useState<'saving' | 'saved' | 'failed' | null>(null);

  const savePicture = async () => {
    const api = apiRef.current;
    if (!api) return;
    setPicture('saving');
    try {
      const blob = await api.capture();
      if (!blob) throw new Error('No picture');
      downloadBlob(blob, volcanoPictureFilename(name));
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
    <section className={viewer.viewer} aria-label={`3D Volcano: ${name}`}>
      <div className={styles.toolbar}>
        <div className={styles.toolbarMain}>{toolbar}</div>
        <div className={styles.toolbarEnd}>
          <button type="button" className="secondary" onClick={() => apiRef.current?.reset()}>
            <RotateCcw aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} /> Reset
            view
          </button>
          <button
            type="button"
            className="secondary"
            disabled={!ready || picture === 'saving'}
            onClick={savePicture}
          >
            <Camera aria-hidden="true" focusable="false" size={20} strokeWidth={2.25} /> Save a
            picture
          </button>
        </div>
      </div>
      <p
        className={picture && picture !== 'saving' ? viewer.pictureStatus : 'visually-hidden'}
        role="status"
      >
        {picture === 'saved' && 'Picture saved! Look in your downloads.'}
        {picture === 'failed' && "Sorry, the picture didn't work. Please try again."}
      </p>
      <div
        className={`${viewer.stage} ${styles.stage}`}
        tabIndex={0}
        role="application"
        aria-roledescription="3D viewer"
        aria-label={`${name} in 3D`}
        aria-describedby={helpId}
        data-testid="volcano-stage"
        onKeyDown={onKeyDown}
      >
        <FpsReadout />
        <Suspense
          fallback={
            <div className={viewer.progress} role="status">
              Building your Volcano…
            </div>
          }
        >
          <VolcanoScene
            params={params}
            name={name}
            erupting={erupting}
            paused={paused}
            reducedMotion={reducedMotion}
            lowQuality={lowQuality}
            apiRef={apiRef}
            onLowFrameRate={onLowFrameRate}
            onReady={() => setReady(true)}
            onBurst={onBurst}
          />
        </Suspense>
      </div>
      <p id={helpId} className={viewer.help}>
        Drag to spin, right-drag or two fingers to slide, scroll or pinch to zoom. With the
        keyboard, use the arrow keys to turn and + or − to zoom.
      </p>
    </section>
  );
}
